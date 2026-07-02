import { NextResponse } from "next/server";
import { OecApiClient, OecApiError } from "@/lib/oec/client";
import { DiskCache, NoopCache, cacheKey } from "@/lib/oec/cache";
import { DEFAULT_CUBE } from "@/lib/oec/queries";
import { loadConcordance } from "@/lib/mapping/hsToNaics";
import { applyMappingPipeline } from "@/lib/mapping/mappingEngine";
import { rollupToSectors } from "@/lib/aggregation/rollup";
import { topSectors, TOP_N_SUBSECTORS_PER_SECTOR } from "@/lib/aggregation/ranking";
import { buildProductTree } from "@/lib/aggregation/productTree";
import { rankPartners } from "@/lib/aggregation/partners";
import { USE_SNAPSHOTS, countrySnapshot } from "@/lib/snapshot";
import { MVP_YEAR, type HsTradeRecord, type TradeFlow, type TradingPartner } from "@/types/domain";
import type { OecPartnerRecord } from "@/lib/oec/types";
import countriesData from "@/data/countries-iso.json";
import { resolve } from "node:path";

const COUNTRY_NAMES = new Map(
  (countriesData as { iso3: string; name: string }[]).map((c) => [c.iso3.toLowerCase(), c.name]),
);

/**
 * GET /api/country/[iso3]
 *
 * Returns 2024 export totals for the given country plus the full Moore Global
 * sector breakdown derived from the HS6 -> NAICS6 -> MGNL pipeline.
 *
 * Pipeline:
 *   1. Pull HS6 trade records from OEC (or the disk cache).
 *   2. Apply HS6 -> NAICS6 -> MGNL sector mapping (lib/mapping/mappingEngine.ts).
 *   3. Roll up to sector and subsector totals (lib/aggregation/rollup.ts).
 *   4. Return the top 5 sectors with their leading subsectors, plus full coverage.
 *
 * Feature flags (env):
 *   OEC_DISABLED=true        -> 503, page falls back to fixtures-only for demo countries
 *   OEC_DISABLE_CACHE=true   -> hit OEC fresh every time
 *   OEC_CACHE_DIR=<path>     -> override cache location (default .cache/oec)
 *   OEC_API_BASE=<url>       -> override OEC tesseract endpoint
 *   OEC_DEFAULT_CUBE=<name>  -> override OEC cube
 */
export async function GET(
  req: Request,
  ctx: { params: Promise<{ iso3: string }> },
) {
  if (process.env.OEC_DISABLED === "true") {
    return NextResponse.json(
      { error: "OEC integration disabled by OEC_DISABLED=true" },
      { status: 503 },
    );
  }

  const { iso3: iso3Raw } = await ctx.params;
  const iso3 = iso3Raw.toLowerCase();
  if (!/^[a-z]{3}$/.test(iso3)) {
    return NextResponse.json({ error: "iso3 must be a 3-letter country code" }, { status: 400 });
  }

  const year = MVP_YEAR;
  const flowParam = new URL(req.url).searchParams.get("flow");
  const flow: TradeFlow = flowParam === "imports" ? "imports" : "exports";
  const hsLevel = "HS6" as const;

  // Deployed (Vercel) serves prebaked snapshots — OEC is unreachable from its IPs. See lib/snapshot.ts.
  if (USE_SNAPSHOTS) {
    const snap = await countrySnapshot(iso3, flow);
    if (snap) return NextResponse.json(snap);
    return NextResponse.json(
      { error: `No offline snapshot for ${iso3} ${flow}. Regenerate with scripts/build-snapshot.mjs.` },
      { status: 404 },
    );
  }

  const cacheDir = process.env.OEC_CACHE_DIR
    ? resolve(process.env.OEC_CACHE_DIR)
    : resolve(".cache/oec");
  const cache = process.env.OEC_DISABLE_CACHE === "true" ? new NoopCache() : new DiskCache(cacheDir);
  const key = cacheKey({ country: iso3, year, flow, hsLevel });

  let records = await cache.get(key);
  let source: "oec" | "cache" = "cache";

  if (!records) {
    source = "oec";
    const client = new OecApiClient(process.env.OEC_API_BASE);
    try {
      records = await client.fetchCountryTrade({
        year,
        flow,
        hsLevel,
        // The selected country sits on the exporter side for exports, importer side for imports.
        exporterIso3: flow === "exports" ? iso3 : undefined,
        importerIso3: flow === "imports" ? iso3 : undefined,
        // Request Section / HS2 / HS4 labels so we can build the product-category browser
        // without HS codes leaking into the default UI.
        includeParents: true,
        cube: process.env.OEC_DEFAULT_CUBE ?? DEFAULT_CUBE,
      });
    } catch (e) {
      if (e instanceof OecApiError) {
        return NextResponse.json(
          { error: e.message, status: e.status ?? 500 },
          { status: 502 },
        );
      }
      throw e;
    }
    await cache.set(key, records);
  }

  if (records.length === 0) {
    return NextResponse.json(
      {
        error: `OEC returned 0 records for ${iso3} ${year} ${flow}. The country code may not exist in cube ${DEFAULT_CUBE}.`,
      },
      { status: 404 },
    );
  }

  // Total + top HS — these don't depend on the mapping pipeline.
  const totalExportsUsd = records.reduce((sum, r) => sum + r.tradeValueUsd, 0);
  const topHs = [...records]
    .sort((a, b) => b.tradeValueUsd - a.tradeValueUsd)
    .slice(0, 20)
    .map((r) => ({ hsCode: r.hsCode, hsLabel: r.hsLabel, valueUsd: r.tradeValueUsd }));

  // Phase 3: run the mapping pipeline.
  const hsRecords: HsTradeRecord[] = records.map((r) => ({
    hs6: r.hsCode,
    hsLabel: r.hsLabel,
    exporterIso3: r.exporterIso3,
    year: r.year,
    flow,
    valueUsd: r.tradeValueUsd,
  }));

  const concordance = loadConcordance();
  const { mapped, coverage } = applyMappingPipeline(hsRecords, concordance);

  // Enrich subsector rollups with the leading HS codes per subsector for the
  // Advanced details view.
  const allSectors = rollupToSectors(mapped);
  const topSectorsList = topSectors(allSectors);

  // For each top subsector, attach the top 3 HS codes contributing to it.
  for (const sector of topSectorsList) {
    for (const sub of sector.subsectors) {
      const hsInSub = mapped
        .filter((m) => m.sectorId === sub.sectorId && m.subsectorId === sub.subsectorId)
        .reduce((acc, m) => {
          acc.set(m.hs6, (acc.get(m.hs6) ?? 0) + m.valueUsd);
          return acc;
        }, new Map<string, number>());
      const topHsForSub = [...hsInSub.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([hs6, value]) => {
          const label = records.find((r) => r.hsCode === hs6)?.hsLabel;
          return { hs6, hsLabel: label, valueUsd: value };
        });
      sub.topHs = topHsForSub;
    }
  }

  const unmappedUsd = coverage.unmappedHsUsd + coverage.unmappedNaicsUsd;

  // Native HS product hierarchy (Section → HS2 → HS4 → HS6) for the product browser.
  const productTree = buildProductTree(records);

  // Best-effort: top trading partners for the deterministic narrative sentence. Shares the
  // same disk cache as /api/country/[iso3]/partners, so the panel's later fetch hits cache.
  // A failure here must not break the country result — the narrative simply omits partners.
  let topPartners: TradingPartner[] = [];
  try {
    const partnerCache =
      process.env.OEC_DISABLE_CACHE === "true"
        ? new NoopCache<OecPartnerRecord[]>()
        : new DiskCache<OecPartnerRecord[]>(cacheDir);
    const partnerKey = cacheKey({ country: iso3, year, flow, view: "partners" });
    let partnerRecords = await partnerCache.get(partnerKey);
    if (!partnerRecords) {
      const client = new OecApiClient(process.env.OEC_API_BASE);
      partnerRecords = await client.fetchCountryPartners({
        year,
        flow,
        iso3,
        cube: process.env.OEC_DEFAULT_CUBE ?? DEFAULT_CUBE,
      });
      await partnerCache.set(partnerKey, partnerRecords);
    }
    topPartners = rankPartners(partnerRecords, (c) => COUNTRY_NAMES.get(c), 3).partners;
  } catch {
    /* leave topPartners empty; narrative omits the partner line */
  }

  return NextResponse.json({
    country: { iso3, year, flow },
    totalExportsUsd,
    hsRecordCount: records.length,
    topHs,
    topSectors: topSectorsList,
    productTree,
    topPartners,
    unmappedUsd,
    unmappedShare: coverage.totalUsd > 0 ? unmappedUsd / coverage.totalUsd : 0,
    coverage,
    source,
    cube: process.env.OEC_DEFAULT_CUBE ?? DEFAULT_CUBE,
    hsLevel,
    fetchedAt: new Date().toISOString(),
    concordanceSize: concordance.size(),
    topSubsectorsPerSector: TOP_N_SUBSECTORS_PER_SECTOR,
  });
}

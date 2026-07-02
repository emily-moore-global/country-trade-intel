import { NextResponse } from "next/server";
import { OecApiClient, OecApiError } from "@/lib/oec/client";
import { DiskCache, NoopCache, cacheKey } from "@/lib/oec/cache";
import { DEFAULT_CUBE } from "@/lib/oec/queries";
import { rankPartners } from "@/lib/aggregation/partners";
import { USE_SNAPSHOTS, productPartnersSnapshot } from "@/lib/snapshot";
import { MVP_YEAR, type PartnerBreakdown, type TradeFlow } from "@/types/domain";
import type { OecPartnerRecord } from "@/lib/oec/types";
import countriesData from "@/data/countries-iso.json";
import { resolve } from "node:path";

const COUNTRY_NAMES = new Map(
  (countriesData as { iso3: string; name: string }[]).map((c) => [c.iso3.toLowerCase(), c.name]),
);

/**
 * GET /api/country/[iso3]/product/[hs6]/partners?flow=exports|imports
 *
 * On-demand "where does this product go / come from" cut: top partner countries for a single
 * HS6 product. Fetched lazily when a user opens a product in the browser, so we never pull the
 * full product×partner matrix up front. Disk-cached per (country, flow, product).
 */
export async function GET(
  req: Request,
  ctx: { params: Promise<{ iso3: string; hs6: string }> },
) {
  if (process.env.OEC_DISABLED === "true") {
    return NextResponse.json(
      { error: "OEC integration disabled by OEC_DISABLED=true" },
      { status: 503 },
    );
  }

  const { iso3: iso3Raw, hs6 } = await ctx.params;
  const iso3 = iso3Raw.toLowerCase();
  if (!/^[a-z]{3}$/.test(iso3)) {
    return NextResponse.json({ error: "iso3 must be a 3-letter country code" }, { status: 400 });
  }
  if (!/^\d{6}$/.test(hs6)) {
    return NextResponse.json({ error: "hs6 must be a 6-digit HS code" }, { status: 400 });
  }

  const flowParam = new URL(req.url).searchParams.get("flow");
  const flow: TradeFlow = flowParam === "imports" ? "imports" : "exports";
  const year = MVP_YEAR;

  if (USE_SNAPSHOTS) {
    const snap = productPartnersSnapshot(iso3, flow, hs6);
    if (snap) return NextResponse.json(snap);
    return NextResponse.json(
      { error: "Per-product destinations for this product aren't in the offline dataset." },
      { status: 404 },
    );
  }

  const cacheDir = process.env.OEC_CACHE_DIR
    ? resolve(process.env.OEC_CACHE_DIR)
    : resolve(".cache/oec");
  const cache =
    process.env.OEC_DISABLE_CACHE === "true"
      ? new NoopCache<OecPartnerRecord[]>()
      : new DiskCache<OecPartnerRecord[]>(cacheDir);
  const key = cacheKey({ country: iso3, year, flow, view: `product_${hs6}` });

  let records = await cache.get(key);
  let source: "oec" | "cache" = "cache";

  if (!records) {
    source = "oec";
    const client = new OecApiClient(process.env.OEC_API_BASE);
    try {
      records = await client.fetchCountryPartners({
        year,
        flow,
        iso3,
        hs6Filter: hs6,
        cube: process.env.OEC_DEFAULT_CUBE ?? DEFAULT_CUBE,
      });
    } catch (e) {
      if (e instanceof OecApiError) {
        return NextResponse.json({ error: e.message, status: e.status ?? 500 }, { status: 502 });
      }
      throw e;
    }
    await cache.set(key, records);
  }

  if (records.length === 0) {
    return NextResponse.json(
      { error: `OEC returned 0 partner records for ${iso3} ${year} ${flow} of HS ${hs6}.` },
      { status: 404 },
    );
  }

  const { totalUsd, partnerCount, partners } = rankPartners(records, (code) =>
    COUNTRY_NAMES.get(code),
  );

  const body: PartnerBreakdown & { source: "oec" | "cache"; cube: string; fetchedAt: string } = {
    iso3,
    year,
    flow,
    totalUsd,
    partnerCount,
    partners,
    hs6,
    source,
    cube: process.env.OEC_DEFAULT_CUBE ?? DEFAULT_CUBE,
    fetchedAt: new Date().toISOString(),
  };

  return NextResponse.json(body);
}

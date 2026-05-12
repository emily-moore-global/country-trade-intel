import { NextResponse } from "next/server";
import { OecApiClient, OecApiError } from "@/lib/oec/client";
import { DiskCache, NoopCache, cacheKey } from "@/lib/oec/cache";
import { DEFAULT_CUBE } from "@/lib/oec/queries";
import { MVP_YEAR } from "@/types/domain";
import { resolve } from "node:path";

/**
 * GET /api/country/[iso3]
 *
 * Returns 2024 export totals for the given country, sourced from the OEC
 * tesseract API. Full HS6 records are persisted to a server-side disk cache
 * (gitignored .cache/oec/) so subsequent requests for the same country are
 * served instantly without re-hitting the rate-limited free tier.
 *
 * Response shape (Phase 2):
 *   {
 *     country: { iso3, year, flow },
 *     totalExportsUsd: number,
 *     hsRecordCount: number,
 *     topHs: Array<{ hsCode, hsLabel?, valueUsd }>,   // top 20 by value
 *     source: "oec" | "cache",
 *     cube: string,
 *     hsLevel: "HS6" | "HS4",
 *     fetchedAt: ISO timestamp
 *   }
 *
 * The full sector breakdown is NOT computed here — that's Phase 3 (HS->NAICS->MGNL).
 *
 * Disable OEC entirely with `OEC_DISABLED=true` in .env to make this route
 * return 503 (the page then falls back to fixtures only).
 */
export async function GET(
  _req: Request,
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
  const flow = "exports" as const;
  const hsLevel = "HS6" as const;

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
        exporterIso3: iso3,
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
        error: `OEC returned 0 records for ${iso3} ${year} exports. The country code may not exist in cube ${DEFAULT_CUBE}.`,
      },
      { status: 404 },
    );
  }

  const totalExportsUsd = records.reduce((sum, r) => sum + r.tradeValueUsd, 0);

  const topHs = [...records]
    .sort((a, b) => b.tradeValueUsd - a.tradeValueUsd)
    .slice(0, 20)
    .map((r) => ({ hsCode: r.hsCode, hsLabel: r.hsLabel, valueUsd: r.tradeValueUsd }));

  return NextResponse.json({
    country: { iso3, year, flow },
    totalExportsUsd,
    hsRecordCount: records.length,
    topHs,
    source,
    cube: process.env.OEC_DEFAULT_CUBE ?? DEFAULT_CUBE,
    hsLevel,
    fetchedAt: new Date().toISOString(),
  });
}

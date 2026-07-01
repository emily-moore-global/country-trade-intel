import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import { resolve } from "node:path";
import { loadConcordance } from "@/lib/mapping/hsToNaics";
import { applyMappingPipeline } from "@/lib/mapping/mappingEngine";
import { lookupNaics } from "@/lib/mapping/naicsToInternal";
import type { HsTradeRecord } from "@/types/domain";
import type { OecTradeRecord } from "@/lib/oec/types";

/**
 * GET /api/coverage-report
 *
 * Reports mapping coverage gaps across whatever countries are already in the
 * disk cache (.cache/oec/). For each HS6 code that failed to map, aggregates
 * the unmapped trade value across all cached countries and reports the largest
 * contributors first. This is the input you need to decide whether any
 * fallback layers earn their keep (NAICS hierarchy walk-up, HS chapter
 * fallback, or an explicit exclusion list for non-interpretable codes).
 *
 * Query params:
 *   format=csv | json   (default json)
 *   limit=N             (default 100)
 *
 * The report only covers countries that are already cached. To include a new
 * country, fetch /api/country/<iso3> first to warm the cache.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const format = url.searchParams.get("format") === "csv" ? "csv" : "json";
  const limit = Math.max(1, Math.min(1000, Number(url.searchParams.get("limit") ?? 100)));

  const cacheDir = process.env.OEC_CACHE_DIR
    ? resolve(process.env.OEC_CACHE_DIR)
    : resolve(".cache/oec");

  // Discover cached countries. This report is about EXPORT mapping coverage (its original
  // scope), so only export HS-level trade files are aggregated. Import files and other cached
  // cuts (`_partners.json`, `_product_*.json`) have different shapes/semantics and are excluded
  // so they neither pollute the gap totals nor double-count a country.
  let cacheFiles: string[] = [];
  try {
    cacheFiles = (await fs.readdir(cacheDir)).filter(
      (f) => f.endsWith("_exports_HS6.json") || f.endsWith("_exports_HS4.json"),
    );
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") {
      return NextResponse.json(
        { error: "No cached countries yet. Hit /api/country/<iso3> for at least one country first." },
        { status: 404 },
      );
    }
    throw e;
  }
  if (cacheFiles.length === 0) {
    return NextResponse.json(
      { error: "Cache directory exists but is empty. Hit /api/country/<iso3> first." },
      { status: 404 },
    );
  }

  const concordance = loadConcordance();

  // Aggregate unmapped value across countries, partitioned by reason.
  type GapRow = {
    hs6: string;
    naics6: string | null;
    naicsTitle?: string;
    reason: "no_hs_naics_link" | "naics_not_in_mgnl";
    unmappedUsd: number;
    countries: Set<string>;
    hsLabel?: string;
  };
  const gaps = new Map<string, GapRow>(); // key = `${reason}:${hs6}:${naics6 ?? "-"}`

  const perCountry: { iso3: string; totalUsd: number; mappedUsd: number; coverage: number }[] = [];

  for (const filename of cacheFiles) {
    const [iso3] = filename.split("_");
    let raw: string;
    try {
      raw = await fs.readFile(resolve(cacheDir, filename), "utf-8");
    } catch {
      continue;
    }
    let records: OecTradeRecord[];
    try {
      records = JSON.parse(raw) as OecTradeRecord[];
    } catch {
      continue;
    }
    if (!Array.isArray(records) || records.length === 0) continue;

    const hsRecords: HsTradeRecord[] = records.map((r) => ({
      hs6: r.hsCode,
      hsLabel: r.hsLabel,
      exporterIso3: r.exporterIso3,
      year: r.year,
      flow: "exports",
      valueUsd: r.tradeValueUsd,
    }));

    const { mapped, coverage } = applyMappingPipeline(hsRecords, concordance);
    perCountry.push({
      iso3,
      totalUsd: coverage.totalUsd,
      mappedUsd: coverage.mappedUsd,
      coverage: coverage.coverage,
    });

    for (const m of mapped) {
      if (!m.isUnmapped) continue;
      const reason: GapRow["reason"] =
        m.naics6 == null ? "no_hs_naics_link" : "naics_not_in_mgnl";
      const key = `${reason}:${m.hs6}:${m.naics6 ?? "-"}`;
      const existing = gaps.get(key);
      const naicsTitle = m.naics6 ? lookupNaics(m.naics6)?.naicsTitle : undefined;
      const hsLabel = records.find((r) => r.hsCode === m.hs6)?.hsLabel;
      if (existing) {
        existing.unmappedUsd += m.valueUsd;
        existing.countries.add(iso3);
        if (!existing.hsLabel && hsLabel) existing.hsLabel = hsLabel;
        if (!existing.naicsTitle && naicsTitle) existing.naicsTitle = naicsTitle;
      } else {
        gaps.set(key, {
          hs6: m.hs6,
          naics6: m.naics6,
          naicsTitle,
          reason,
          unmappedUsd: m.valueUsd,
          countries: new Set([iso3]),
          hsLabel,
        });
      }
    }
  }

  const sorted = [...gaps.values()].sort((a, b) => b.unmappedUsd - a.unmappedUsd).slice(0, limit);

  if (format === "csv") {
    const lines = [
      ["reason", "hs6", "hs_label", "naics6", "naics_title", "unmapped_usd", "country_count", "countries"].join(","),
      ...sorted.map((g) =>
        [
          g.reason,
          g.hs6,
          csv(g.hsLabel ?? ""),
          g.naics6 ?? "",
          csv(g.naicsTitle ?? ""),
          g.unmappedUsd.toFixed(0),
          g.countries.size,
          [...g.countries].sort().join("|"),
        ].join(","),
      ),
    ];
    return new NextResponse(lines.join("\n") + "\n", {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": 'attachment; filename="coverage-report.csv"',
      },
    });
  }

  return NextResponse.json({
    cachedCountries: perCountry.length,
    perCountry: perCountry.sort((a, b) => b.totalUsd - a.totalUsd),
    topGaps: sorted.map((g) => ({
      reason: g.reason,
      hs6: g.hs6,
      hsLabel: g.hsLabel,
      naics6: g.naics6,
      naicsTitle: g.naicsTitle,
      unmappedUsd: g.unmappedUsd,
      countries: [...g.countries].sort(),
    })),
    limit,
  });
}

function csv(s: string): string {
  if (!s) return "";
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

"use client";

import type { CountryTradeResult, LiveCountrySummary } from "@/types/domain";
import { getFixture } from "@/data/fixtures";
import countriesData from "@/data/countries-iso.json";

interface CountryIsoEntry {
  iso3: string;
  iso2?: string;
  name: string;
  region?: string;
}

/**
 * Client-side fetch helper for the Phase 2 API route.
 * Throws on HTTP error so the caller can decide how to fall back.
 */
export async function fetchLiveCountry(iso3: string, signal?: AbortSignal): Promise<LiveCountrySummary> {
  const res = await fetch(`/api/country/${iso3.toLowerCase()}`, { signal });
  if (!res.ok) {
    let detail: string | undefined;
    try {
      const body = await res.json();
      detail = body?.error;
    } catch {
      /* ignore */
    }
    throw new Error(detail ?? `API responded ${res.status}`);
  }
  return (await res.json()) as LiveCountrySummary;
}

/**
 * Combine the live OEC summary with whatever Phase 1 fixture is available
 * for the same country, producing a CountryTradeResult that the existing
 * UI components can render unchanged.
 *
 * Two outcomes:
 *
 * 1. Fixture exists -> use the fixture's sector / subsector breakdown but
 *    overwrite total exports with the real OEC value. The sector totals will
 *    NOT add up to the new total — that's the honest result; we don't rescale
 *    invented numbers. The provenance source is "oec+fixture-sectors" so the
 *    methodology drawer can flag the hybrid status.
 *
 * 2. No fixture -> synthesise an empty-sectors result with the real total,
 *    flagged as "oec-pending-mapping". The page renders a Phase 3 placeholder
 *    in place of the sector breakdown.
 */
export function combineLiveAndFixture(
  iso3: string,
  live: LiveCountrySummary,
): CountryTradeResult {
  const country = lookupCountry(iso3) ?? {
    iso3: iso3.toLowerCase(),
    name: iso3.toUpperCase(),
  };
  const fixture = getFixture(iso3);

  if (fixture) {
    return {
      ...fixture,
      country: { ...fixture.country, ...country },
      totalExportsUsd: live.totalExportsUsd,
      topHs: live.topHs,
      provenance: {
        source: "oec+fixture-sectors",
        cube: live.cube,
        fetchedAt: live.fetchedAt,
        hsLevel: live.hsLevel,
        taxonomyGeneratedAt: fixture.provenance.taxonomyGeneratedAt,
        cached: live.source === "cache",
        notes:
          "Total exports are live from OEC. Sector breakdown is still illustrative (Phase 1 fixture); the full HS→NAICS mapping pipeline lands in Phase 3.",
      },
    };
  }

  return {
    country,
    year: live.country.year,
    flow: live.country.flow,
    totalExportsUsd: live.totalExportsUsd,
    topSectors: [],
    unmappedUsd: live.totalExportsUsd,
    unmappedShare: 1,
    coverage: {
      totalUsd: live.totalExportsUsd,
      mappedUsd: 0,
      unmappedHsUsd: 0,
      unmappedNaicsUsd: 0,
      coverage: 0,
    },
    topHs: live.topHs,
    provenance: {
      source: "oec-pending-mapping",
      cube: live.cube,
      fetchedAt: live.fetchedAt,
      hsLevel: live.hsLevel,
      taxonomyGeneratedAt: "n/a in Phase 2",
      cached: live.source === "cache",
      notes:
        "Total exports are live from OEC. The sector breakdown will be available in Phase 3 once the HS→NAICS concordance is plumbed into the mapping pipeline.",
    },
  };
}

function lookupCountry(iso3: string): CountryIsoEntry | undefined {
  const target = iso3.toLowerCase();
  return (countriesData as CountryIsoEntry[]).find((c) => c.iso3.toLowerCase() === target);
}

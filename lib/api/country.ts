"use client";

import type {
  CountryTradeResult,
  LiveCountrySummary,
  PartnerBreakdown,
  TradeFlow,
} from "@/types/domain";
import { getFixture } from "@/data/fixtures";
import countriesData from "@/data/countries-iso.json";

interface CountryIsoEntry {
  iso3: string;
  iso2?: string;
  name: string;
  region?: string;
}

/**
 * Client-side fetch helper. Throws on HTTP error so the caller can fall back
 * to a fixture if one is available (used when OEC is unreachable).
 */
export async function fetchLiveCountry(
  iso3: string,
  flow: TradeFlow = "exports",
  signal?: AbortSignal,
): Promise<LiveCountrySummary> {
  const res = await fetch(`/api/country/${iso3.toLowerCase()}?flow=${flow}`, { signal });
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

/** Response of GET /api/country/[iso3]/partners (PartnerBreakdown + provenance). */
export type PartnerResponse = PartnerBreakdown & {
  source: "oec" | "cache";
  cube: string;
  fetchedAt: string;
};

export async function fetchPartners(
  iso3: string,
  flow: TradeFlow = "exports",
  signal?: AbortSignal,
): Promise<PartnerResponse> {
  const res = await fetch(`/api/country/${iso3.toLowerCase()}/partners?flow=${flow}`, { signal });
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
  return (await res.json()) as PartnerResponse;
}

/** On-demand top partners for a single HS6 product (destinations/origins for that product). */
export async function fetchProductPartners(
  iso3: string,
  hs6: string,
  flow: TradeFlow = "exports",
  signal?: AbortSignal,
): Promise<PartnerResponse> {
  const res = await fetch(
    `/api/country/${iso3.toLowerCase()}/product/${hs6}/partners?flow=${flow}`,
    { signal },
  );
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
  return (await res.json()) as PartnerResponse;
}

/**
 * Turn the Phase 3 live API response into a CountryTradeResult that the UI
 * components render. Pure projection — no fixture data involved.
 */
export function liveToResult(iso3: string, live: LiveCountrySummary): CountryTradeResult {
  const country = lookupCountry(iso3) ?? {
    iso3: iso3.toLowerCase(),
    name: iso3.toUpperCase(),
  };
  return {
    country,
    year: live.country.year,
    flow: live.country.flow,
    totalExportsUsd: live.totalExportsUsd,
    topSectors: live.topSectors,
    unmappedUsd: live.unmappedUsd,
    unmappedShare: live.unmappedShare,
    coverage: live.coverage,
    topHs: live.topHs,
    productTree: live.productTree,
    topPartners: live.topPartners,
    provenance: {
      source: "oec",
      cube: live.cube,
      fetchedAt: live.fetchedAt,
      hsLevel: live.hsLevel,
      taxonomyGeneratedAt: "see data/mgnl-sector-taxonomy.json",
      cached: live.source === "cache",
      notes: `Mapped via ${live.concordanceSize.toLocaleString()}-row HS6→NAICS concordance and the Moore Global taxonomy. Coverage ${(live.coverage.coverage * 100).toFixed(1)}% of reported trade value.`,
    },
  };
}

/**
 * Fallback when the live API fails (e.g. OEC_DISABLED=true or network error)
 * and the country happens to have a Phase 1 fixture. Returns null otherwise.
 */
export function fixtureFallback(iso3: string): CountryTradeResult | null {
  const fixture = getFixture(iso3);
  return fixture ?? null;
}

function lookupCountry(iso3: string): CountryIsoEntry | undefined {
  const target = iso3.toLowerCase();
  return (countriesData as CountryIsoEntry[]).find((c) => c.iso3.toLowerCase() === target);
}

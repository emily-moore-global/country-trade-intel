import type { OecQueryParams } from "./types";

export const DEFAULT_OEC_BASE = "https://api-v2.oec.world/tesseract/data.jsonrecords";

/**
 * Default cube. Verified against the live cube metadata on 2026-05-08:
 *   GET https://api-v2.oec.world/tesseract/cubes/trade_i_baci_a_22
 *
 * Available years in this cube: 2022, 2023, 2024 (2024 is the latest as of writing).
 * Available measures: "Trade Value" (USD), "Quantity", "Unit Value".
 * Hierarchy "HS22 Official" with levels Section / HS2 / HS4 / HS6 (all "Official"-suffixed).
 */
export const DEFAULT_CUBE = "trade_i_baci_a_22";

/**
 * Dimension level names as the live cube exposes them. The "Official" suffix matters —
 * a query using "HS6" or "Exporter Country" returns 0 rows.
 */
export const HS6_LEVEL = "HS6 Official";
export const HS4_LEVEL = "HS4 Official";
export const EXPORTER_LEVEL = "Exporter Country Official";
export const IMPORTER_LEVEL = "Importer Country Official";

/**
 * Build the URL for a country-level export query at the requested HS level.
 *
 * Country codes are lowercase ISO 3166-1 alpha-3 (e.g. "deu", "bra", "vnm").
 *
 * Example (Germany 2024 exports at HS6):
 *   GET {DEFAULT_OEC_BASE}
 *       ?cube=trade_i_baci_a_22
 *       &drilldowns=Year,HS6 Official,Exporter Country Official
 *       &measures=Trade Value
 *       &Year=2024
 *       &Exporter Country Official=deu
 *       &parents=false
 *
 * Returns ~5,500 records for a major exporter; ~$1.55T total trade value for Germany 2024.
 */
export function buildCountryExportsUrl(
  params: OecQueryParams,
  base = DEFAULT_OEC_BASE,
): string {
  const url = new URL(base);
  url.searchParams.set("cube", params.cube);

  const hsLevel = params.hsLevel === "HS6" ? HS6_LEVEL : HS4_LEVEL;
  const partyLevel = params.flow === "exports" ? EXPORTER_LEVEL : IMPORTER_LEVEL;

  url.searchParams.set("drilldowns", ["Year", hsLevel, partyLevel].join(","));
  url.searchParams.set("measures", "Trade Value");
  url.searchParams.set("Year", String(params.year));
  // parents=false avoids returning the parent levels of each drilldown — keeps the response slim.
  url.searchParams.set("parents", "false");

  if (params.flow === "exports" && params.exporterIso3) {
    url.searchParams.set(EXPORTER_LEVEL, params.exporterIso3.toLowerCase());
  }
  if (params.flow === "imports" && params.importerIso3) {
    url.searchParams.set(IMPORTER_LEVEL, params.importerIso3.toLowerCase());
  }

  return url.toString();
}

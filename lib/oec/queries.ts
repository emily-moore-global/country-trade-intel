import type { OecQueryParams, OecPartnerQueryParams } from "./types";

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
export const HS2_LEVEL = "HS2 Official";
export const SECTION_LEVEL = "Section Official";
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
  // parents=true additionally returns Section / HS2 / HS4 labels for each HS6 row — used to
  // build the product-category browser. Left false by default to keep responses slim.
  url.searchParams.set("parents", params.includeParents ? "true" : "false");

  if (params.flow === "exports" && params.exporterIso3) {
    url.searchParams.set(EXPORTER_LEVEL, params.exporterIso3.toLowerCase());
  }
  if (params.flow === "imports" && params.importerIso3) {
    url.searchParams.set(IMPORTER_LEVEL, params.importerIso3.toLowerCase());
  }
  if (params.hs6Filter) {
    // Filter to a single HS6 product (the level name doubles as the filter key in tesseract).
    url.searchParams.set(HS6_LEVEL, params.hs6Filter);
  }

  return url.toString();
}

/**
 * Build the URL for a bilateral partner query: for the selected country, the total trade
 * value to/from each partner country on the opposite side of the flow.
 *
 *  - exports: selected country is the exporter; partners are the importer (destination) countries.
 *  - imports: selected country is the importer; partners are the exporter (origin) countries.
 *
 * Example (Ireland 2024 export destinations):
 *   GET {DEFAULT_OEC_BASE}
 *       ?cube=trade_i_baci_a_22
 *       &drilldowns=Year,Exporter Country Official,Importer Country Official
 *       &measures=Trade Value
 *       &Year=2024
 *       &Exporter Country Official=irl
 *       &parents=false
 * Returns one row per partner (~200 rows for Ireland); top destinations are US, DE, GB, CN, NL.
 *
 * Optionally restrict to a single HS6 product (on-demand "destinations for this product").
 */
export function buildCountryPartnersUrl(
  params: OecPartnerQueryParams,
  base = DEFAULT_OEC_BASE,
): string {
  const url = new URL(base);
  url.searchParams.set("cube", params.cube);

  const selfLevel = params.flow === "exports" ? EXPORTER_LEVEL : IMPORTER_LEVEL;
  const partnerLevel = params.flow === "exports" ? IMPORTER_LEVEL : EXPORTER_LEVEL;

  url.searchParams.set("drilldowns", ["Year", selfLevel, partnerLevel].join(","));
  url.searchParams.set("measures", "Trade Value");
  url.searchParams.set("Year", String(params.year));
  url.searchParams.set("parents", "false");
  url.searchParams.set(selfLevel, params.iso3.toLowerCase());
  if (params.hs6Filter) {
    url.searchParams.set(HS6_LEVEL, params.hs6Filter);
    // Filtering by HS6 requires the HS6 level to be part of the query; add it as a drilldown
    // so tesseract accepts the cut (the row still carries the partner breakdown).
    url.searchParams.set("drilldowns", ["Year", selfLevel, partnerLevel, HS6_LEVEL].join(","));
  }

  return url.toString();
}

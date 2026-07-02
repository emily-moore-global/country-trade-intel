import { z } from "zod";

/**
 * OEC API v2 (tesseract) response schema for `data.jsonrecords`.
 * Reference: https://oec.world/en/resources/api
 *
 * Example query (HS6, exports from Germany in 2024 — to be confirmed against the live cube):
 *   GET https://api-v2.oec.world/tesseract/data.jsonrecords
 *       ?cube=trade_i_baci_a_22
 *       &drilldowns=Year,HS6,Exporter+Country
 *       &measures=Trade+Value
 *       &Year=2024
 *       &Exporter+Country=deu
 *       &locale=en
 */
export const OecJsonRecordsResponse = z.object({
  data: z.array(z.record(z.string(), z.unknown())),
});

export type OecJsonRecordsResponse = z.infer<typeof OecJsonRecordsResponse>;

/** Normalised OEC trade record after we project the relevant fields. */
export interface OecTradeRecord {
  year: number;
  hsCode: string;
  hsLabel?: string;
  exporterIso3: string;
  importerIso3?: string;
  tradeValueUsd: number;
  /** HS hierarchy labels, populated only when the query requests parents (used by the product browser). */
  hs2Code?: string;
  hs2Label?: string;
  hs4Code?: string;
  hs4Label?: string;
  sectionLabel?: string;
}

/**
 * A bilateral (partner) trade record: for the selected country, one partner country
 * on the opposite side of the flow, with the total trade value between them.
 */
export interface OecPartnerRecord {
  year: number;
  /** ISO3 (lowercase) of the partner country. */
  partnerIso3: string;
  /** OEC's display name for the partner country. */
  partnerName?: string;
  tradeValueUsd: number;
}

/** Parameters used to build an OEC tesseract query. */
export interface OecQueryParams {
  cube: string;
  year: number;
  exporterIso3?: string;
  importerIso3?: string;
  hsLevel: "HS4" | "HS6";
  flow: "exports" | "imports";
  /** When true, request the HS hierarchy parents (Section / HS2 / HS4) alongside HS6. */
  includeParents?: boolean;
  /** Restrict an HS-level query to a single HS6 code (used for the on-demand product×partner cut). */
  hs6Filter?: string;
}

/** Parameters for a bilateral partner query (top trading partners for one country). */
export interface OecPartnerQueryParams {
  cube: string;
  year: number;
  flow: "exports" | "imports";
  /** The selected country whose partners we want (ISO3, any case). */
  iso3: string;
  /** Optional: restrict to a single HS6 product (on-demand "destinations for this product"). */
  hs6Filter?: string;
}

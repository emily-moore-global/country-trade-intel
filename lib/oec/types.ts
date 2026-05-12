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
}

/** Parameters used to build an OEC tesseract query. */
export interface OecQueryParams {
  cube: string;
  year: number;
  exporterIso3?: string;
  importerIso3?: string;
  hsLevel: "HS4" | "HS6";
  flow: "exports" | "imports";
}

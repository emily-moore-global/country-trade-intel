/**
 * Domain types for the Country Trade Sector Intelligence Tool.
 *
 * The pipeline is: HS product trade record -> NAICS6 -> MGNL Subsector -> MGNL Sector.
 * Every transform tracks the trade value it could and could not map; nothing is silently dropped.
 */

export type CountryIso3 = string;
export type Hs6 = string;
export type Naics6 = string;
export type SectorId = number;
export type SubsectorId = number;

export type TradeFlow = "exports" | "imports";

export const MVP_YEAR = 2024 as const;
export type Year = typeof MVP_YEAR | number;

export interface Country {
  iso3: CountryIso3;
  iso2?: string;
  name: string;
  region?: string;
}

export interface HsTradeRecord {
  hs6: Hs6;
  hsLabel?: string;
  exporterIso3: CountryIso3;
  year: Year;
  flow: TradeFlow;
  /** Trade value in USD (current). */
  valueUsd: number;
}

export interface HsToNaicsLink {
  hs6: Hs6;
  naics6: Naics6;
  /** Share of HS6 trade value attributed to this NAICS6 row (0..1). Sum across links for one HS6 should equal 1. */
  weight: number;
}

export interface NaicsToInternal {
  naics6: Naics6;
  naicsTitle: string;
  sectorId: SectorId;
  subsectorId: SubsectorId;
  naceCode?: string;
  naceDescription?: string;
}

export interface MgnlSector {
  id: SectorId;
  name: string;
}

export interface MgnlSubsector {
  sectorId: SectorId;
  subsectorId: SubsectorId;
  name: string;
}

export interface SectorTaxonomy {
  source: string;
  generatedAt: string;
  sectors: MgnlSector[];
  subsectors: MgnlSubsector[];
  naicsToInternal: NaicsToInternal[];
}

export interface MappedTradeRecord {
  hs6: Hs6;
  naics6: Naics6 | null;
  sectorId: SectorId | null;
  subsectorId: SubsectorId | null;
  /** Value attributed to this NAICS6 after weight split. */
  valueUsd: number;
  /** True if the record could not be mapped to a NAICS6 or to an internal sector. */
  isUnmapped: boolean;
}

export interface SubsectorRollup {
  sectorId: SectorId;
  sectorName: string;
  subsectorId: SubsectorId;
  subsectorName: string;
  valueUsd: number;
  share: number; // share of mapped sector total
  topHs?: { hs6: Hs6; hsLabel?: string; valueUsd: number }[];
}

export interface SectorRollup {
  sectorId: SectorId;
  sectorName: string;
  valueUsd: number;
  share: number; // share of mapped country total
  subsectors: SubsectorRollup[];
}

export interface MappingCoverage {
  /** Sum of input trade values seen. */
  totalUsd: number;
  /** Value successfully mapped through HS6 -> NAICS6 -> sector. */
  mappedUsd: number;
  /** Value that failed at HS6 -> NAICS6 (no concordance link). */
  unmappedHsUsd: number;
  /** Value that mapped to NAICS6 but failed NAICS6 -> sector lookup. */
  unmappedNaicsUsd: number;
  /** mappedUsd / totalUsd (0..1). */
  coverage: number;
}

export interface CountryTradeResult {
  country: Country;
  year: Year;
  flow: TradeFlow;
  totalExportsUsd: number;
  topSectors: SectorRollup[];
  unmappedUsd: number;
  unmappedShare: number;
  coverage: MappingCoverage;
  /** Top HS6 codes by value, sourced from OEC when available. Optional in Phase 1. */
  topHs?: { hsCode: string; hsLabel?: string; valueUsd: number }[];
  /** Provenance for the methodology drawer. */
  provenance: ResultProvenance;
}

/**
 * Source of truth for the trade total in the result.
 *
 * - "fixture": all numbers (total + sectors) come from the Phase 1 fixture.
 * - "oec": all numbers come from the OEC API + the real mapping pipeline (Phase 3).
 * - "oec+fixture-sectors": Phase 2 hybrid — total comes from OEC, sectors are still
 *    fixture-derived because the HS->NAICS concordance isn't fully wired in yet.
 * - "oec-pending-mapping": Phase 2 — total from OEC, sectors not available
 *    because no fixture exists for this country.
 */
export type ResultSource =
  | "fixture"
  | "oec"
  | "oec+fixture-sectors"
  | "oec-pending-mapping";

export interface ResultProvenance {
  source: ResultSource;
  cube?: string;
  fetchedAt: string;
  hsLevel: "HS4" | "HS6";
  taxonomyGeneratedAt: string;
  notes?: string;
  /** True when the underlying records were served from disk cache rather than a live OEC fetch. */
  cached?: boolean;
}

/**
 * Phase 2 API response shape for /api/country/[iso3].
 *
 * This is intentionally narrower than CountryTradeResult — it does not include
 * the sector breakdown because that requires the Phase 3 mapping pipeline.
 */
export interface LiveCountrySummary {
  country: { iso3: CountryIso3; year: Year; flow: TradeFlow };
  totalExportsUsd: number;
  hsRecordCount: number;
  topHs: { hsCode: string; hsLabel?: string; valueUsd: number }[];
  source: "oec" | "cache";
  cube: string;
  hsLevel: "HS4" | "HS6";
  fetchedAt: string;
}

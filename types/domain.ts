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

/** One trading partner and its share of the selected country's trade for a given flow. */
export interface TradingPartner {
  iso3: CountryIso3;
  name: string;
  valueUsd: number;
  /** Share of the country's total trade value for this flow (0..1). */
  share: number;
}

/** Top trading partners for one country + flow (export destinations or import origins). */
export interface PartnerBreakdown {
  iso3: CountryIso3;
  year: Year;
  flow: TradeFlow;
  /** Total trade value for this flow across all partners (the denominator for shares). */
  totalUsd: number;
  partnerCount: number;
  partners: TradingPartner[];
  /** Present only for the on-demand product×partner cut. */
  hs6?: Hs6;
  hsLabel?: string;
}

/** A node in the native HS product hierarchy: Section → HS2 → HS4 → HS6. */
export interface ProductNode {
  /** HS code at this level ("" for the synthetic Section grouping). */
  code: string;
  label: string;
  valueUsd: number;
  /** Share of the parent node's value (0..1). */
  share: number;
  children?: ProductNode[];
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
  /** Native HS product hierarchy (Section → HS2 → HS4 → HS6) for the product browser. */
  productTree?: ProductNode[];
  /** Top trading partners for this flow (top few), used by the deterministic narrative. */
  topPartners?: TradingPartner[];
  /** Provenance for the methodology drawer. */
  provenance: ResultProvenance;
}

/**
 * Source of truth for the trade total in the result.
 *
 * - "oec": numbers come from the OEC API + the live HS6→NAICS6→MGNL mapping pipeline.
 * - "fixture": Phase 1 illustrative fixture — only served as a fallback when OEC is unreachable.
 */
export type ResultSource = "fixture" | "oec";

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
 * Phase 3 API response shape for /api/country/[iso3].
 *
 * Includes the full sector rollup derived from the HS6 -> NAICS6 -> MGNL pipeline,
 * plus the top HS6 codes and coverage breakdown. The page consumes this directly
 * (no fixture blending needed; fixtures only kick in if OEC_DISABLED=true).
 */
export interface LiveCountrySummary {
  country: { iso3: CountryIso3; year: Year; flow: TradeFlow };
  totalExportsUsd: number;
  hsRecordCount: number;
  topHs: { hsCode: string; hsLabel?: string; valueUsd: number }[];
  topSectors: SectorRollup[];
  productTree: ProductNode[];
  topPartners: TradingPartner[];
  unmappedUsd: number;
  unmappedShare: number;
  coverage: MappingCoverage;
  source: "oec" | "cache";
  cube: string;
  hsLevel: "HS4" | "HS6";
  fetchedAt: string;
  concordanceSize: number;
}

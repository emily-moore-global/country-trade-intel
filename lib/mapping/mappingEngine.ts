import type {
  HsTradeRecord,
  MappedTradeRecord,
  MappingCoverage,
} from "@/types/domain";
import { HsToNaicsConcordance } from "./hsToNaics";
import { lookupNaics } from "./naicsToInternal";

/**
 * Apply the full HS6 -> NAICS6 -> internal sector pipeline to a list of HS trade records.
 *
 * Many-to-many handling: if an HS6 maps to multiple NAICS6 rows (each with a `weight`),
 * the trade value is split proportionally. The default policy when no weights are supplied
 * is equal-split across all matching rows. This is documented in the methodology drawer.
 *
 * Coverage tracking: every dollar of input value lands in exactly one of:
 *   - mappedUsd       (HS6 -> NAICS6 -> sector all succeeded)
 *   - unmappedHsUsd   (no concordance link from HS6)
 *   - unmappedNaicsUsd (linked to NAICS6 that is not in our internal taxonomy)
 */
export function applyMappingPipeline(
  records: HsTradeRecord[],
  concordance: HsToNaicsConcordance,
): { mapped: MappedTradeRecord[]; coverage: MappingCoverage } {
  const mapped: MappedTradeRecord[] = [];
  let totalUsd = 0;
  let mappedUsd = 0;
  let unmappedHsUsd = 0;
  let unmappedNaicsUsd = 0;

  for (const rec of records) {
    totalUsd += rec.valueUsd;
    const links = concordance.lookup(rec.hs6);

    if (links.length === 0) {
      unmappedHsUsd += rec.valueUsd;
      mapped.push({
        hs6: rec.hs6,
        naics6: null,
        sectorId: null,
        subsectorId: null,
        valueUsd: rec.valueUsd,
        isUnmapped: true,
      });
      continue;
    }

    const totalWeight = links.reduce((acc, l) => acc + l.weight, 0) || links.length;

    for (const link of links) {
      const w = (link.weight || 1) / totalWeight;
      const portion = rec.valueUsd * w;
      const internal = lookupNaics(link.naics6);

      if (!internal) {
        unmappedNaicsUsd += portion;
        mapped.push({
          hs6: rec.hs6,
          naics6: link.naics6,
          sectorId: null,
          subsectorId: null,
          valueUsd: portion,
          isUnmapped: true,
        });
        continue;
      }

      mappedUsd += portion;
      mapped.push({
        hs6: rec.hs6,
        naics6: link.naics6,
        sectorId: internal.sectorId,
        subsectorId: internal.subsectorId,
        valueUsd: portion,
        isUnmapped: false,
      });
    }
  }

  const coverage: MappingCoverage = {
    totalUsd,
    mappedUsd,
    unmappedHsUsd,
    unmappedNaicsUsd,
    coverage: totalUsd > 0 ? mappedUsd / totalUsd : 0,
  };

  return { mapped, coverage };
}

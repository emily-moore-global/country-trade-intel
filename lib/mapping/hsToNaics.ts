/**
 * HS6 -> NAICS6 concordance loader.
 *
 * Phase 1: ships a clearly-labelled placeholder concordance covering a small
 *          illustrative set of HS6 codes. The structure is deliberately exhaustive
 *          for the codes it covers so the rest of the pipeline can be exercised
 *          end-to-end against fixtures.
 *
 * Phase 3: drop a real concordance CSV at /data/hs-naics-concordance.csv. Two
 *          formats are accepted:
 *
 *              hs6,naics6,weight
 *              010121,112920,1.0
 *
 *          When `weight` is omitted, the loader defaults to equal-split across all
 *          NAICS6 rows for the same HS6.
 *
 * Recommended sources for the real concordance:
 *   - US Census HS->NAICS concordance (maintained by USITC)
 *   - WITS/UN Comtrade concordance tables
 *   - JOC HS-to-SIC-to-NAICS bridges
 *
 * REPLACE THIS PLACEHOLDER WITH A REAL CONCORDANCE BEFORE GOING TO PRODUCTION.
 */

import type { HsToNaicsLink } from "@/types/domain";

/**
 * Tiny illustrative concordance (Phase 1 placeholder).
 * Real Phase 3 implementation will load from CSV/JSON in /data.
 */
// IMPORTANT: NAICS codes here must match the vintage of the MGNL taxonomy
// spreadsheet, which is NAICS 2022. Several common HS->NAICS concordances in
// circulation (notably US Census ones produced before 2022) still use 2017 codes
// — e.g. 336111 ("Automobile Manufacturing") which was merged in 2022 into the
// new 336110 ("Automobile and Light Duty Motor Vehicle Manufacturing"). Using
// pre-2022 codes against this taxonomy will silently drop those rows into the
// "NAICS not in internal taxonomy" bucket. Map to NAICS 2022 only.
const PLACEHOLDER_HS_TO_NAICS: HsToNaicsLink[] = [
  // Passenger vehicles -> Automobile and Light Duty Motor Vehicle Mfg (NAICS 2022: 336110)
  { hs6: "870321", naics6: "336110", weight: 1.0 },
  { hs6: "870322", naics6: "336110", weight: 1.0 },
  { hs6: "870323", naics6: "336110", weight: 1.0 },
  { hs6: "870324", naics6: "336110", weight: 1.0 },
  // Vehicle parts -> Other Motor Vehicle Parts Manufacturing (336390)
  { hs6: "870829", naics6: "336390", weight: 1.0 },
  { hs6: "870839", naics6: "336340", weight: 1.0 }, // Brake parts
  // Pharmaceuticals -> Pharmaceutical Preparation Manufacturing (325412)
  { hs6: "300490", naics6: "325412", weight: 1.0 },
  { hs6: "300210", naics6: "325414", weight: 1.0 },
  // Crude petroleum -> Crude Petroleum Extraction (211120)
  { hs6: "270900", naics6: "211120", weight: 1.0 },
  // Refined petroleum -> Petroleum Refineries (324110)
  { hs6: "271019", naics6: "324110", weight: 1.0 },
];

export class HsToNaicsConcordance {
  private readonly index: Map<string, HsToNaicsLink[]>;

  constructor(links: HsToNaicsLink[]) {
    this.index = new Map();
    for (const link of links) {
      const list = this.index.get(link.hs6) ?? [];
      list.push(link);
      this.index.set(link.hs6, list);
    }
  }

  /**
   * Look up all NAICS6 attributions for a given HS6 code.
   * Returns an empty array when no concordance is available — the caller is responsible
   * for routing the corresponding trade value into the "unmapped" bucket.
   */
  lookup(hs6: string): HsToNaicsLink[] {
    return this.index.get(hs6) ?? [];
  }

  size(): number {
    return this.index.size;
  }
}

/** Phase 1 default: returns the placeholder concordance. */
export function loadPlaceholderConcordance(): HsToNaicsConcordance {
  return new HsToNaicsConcordance(PLACEHOLDER_HS_TO_NAICS);
}

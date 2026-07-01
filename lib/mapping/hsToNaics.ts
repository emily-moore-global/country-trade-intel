/**
 * HS6 -> NAICS6 concordance.
 *
 * Source of truth: data/hs-naics-concordance.csv, built by scripts/build-concordance.py
 * from the US Census Bureau Foreign Trade concordance files (imp + exp), bridged
 * via the Census NAICS 2017 -> 2022 concordance so the codes match the MGNL
 * taxonomy vintage.
 *
 * Format expected (lines starting with `#` are comments and skipped):
 *
 *     hs6,naics6,weight
 *     010121,112920,1.000000
 *
 * When weight is missing or unparseable, equal-split is applied across all rows
 * sharing the same HS6.
 *
 * NAICS vintage caveat: pre-2022 concordances reference codes (e.g. 336111) that
 * were merged in 2022 (into 336110). Always confirm the vintage of any new
 * concordance file before swapping it in. The build script runs the bridge for
 * you when the input is the Census files.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { HsToNaicsLink } from "@/types/domain";

const CONCORDANCE_PATH = resolve("data/hs-naics-concordance.csv");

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

/**
 * Parse the CSV at data/hs-naics-concordance.csv into an HsToNaicsConcordance.
 * Cached at module level — read & parse happens once per server process.
 */
let _cached: HsToNaicsConcordance | undefined;

export function loadConcordance(): HsToNaicsConcordance {
  if (_cached) return _cached;
  const text = readFileSync(CONCORDANCE_PATH, "utf-8");
  const links = parseConcordanceCsv(text);
  _cached = new HsToNaicsConcordance(links);
  return _cached;
}

export function parseConcordanceCsv(text: string): HsToNaicsLink[] {
  const links: HsToNaicsLink[] = [];
  let headerSeen = false;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (!headerSeen) {
      // Accept either "hs6,naics6,weight" header or a data row that happens to
      // start with digits — be lenient.
      if (line.toLowerCase().startsWith("hs6")) {
        headerSeen = true;
        continue;
      }
      headerSeen = true; // no header present; fall through and parse this line
    }
    const [hs6Raw, naics6Raw, weightRaw] = line.split(",");
    if (!hs6Raw || !naics6Raw) continue;
    const hs6 = hs6Raw.trim().padStart(6, "0");
    const naics6 = naics6Raw.trim().padStart(6, "0");
    const w = Number.parseFloat((weightRaw ?? "").trim());
    links.push({ hs6, naics6, weight: Number.isFinite(w) && w > 0 ? w : 0 });
  }

  // If any weights were missing/zero, default to equal-split per HS6 across the
  // rows we have for it. We only do this if at least one weight was zero —
  // otherwise we honour the supplied weights.
  const needsEqualSplit = links.some((l) => l.weight === 0);
  if (needsEqualSplit) {
    const counts = new Map<string, number>();
    for (const l of links) counts.set(l.hs6, (counts.get(l.hs6) ?? 0) + 1);
    for (const l of links) {
      if (l.weight === 0) {
        l.weight = 1 / (counts.get(l.hs6) ?? 1);
      }
    }
  }

  return links;
}

/** Phase 3+: use the real concordance loaded from disk. */
export function loadPlaceholderConcordance(): HsToNaicsConcordance {
  // Kept for backwards compatibility with callers that pre-date Phase 3.
  return loadConcordance();
}

import type { CountryTradeResult, SectorRollup } from "@/types/domain";

/**
 * Deterministic, template-based narrative generator.
 *
 * Phase 1 design choice: no LLM call. The output is reviewable, predictable, and
 * fully derivable from the structured result — which matters for a leadership tool
 * where every figure must be defensible. An LLM-based phrasing layer can be added
 * in v1.1 once the templates are validated.
 */
export function generateNarrative(result: CountryTradeResult): string {
  const { country, year, totalExportsUsd, topSectors, coverage, flow, topPartners } = result;
  const noun = flow === "imports" ? "import" : "export";
  const plural = flow === "imports" ? "imports" : "exports";
  if (topSectors.length === 0) {
    return `${country.name}'s ${year} ${noun} profile could not be mapped to internal sectors with the current concordance. Mapping coverage: ${(coverage.coverage * 100).toFixed(0)}%.`;
  }

  const lead = topSectors.slice(0, 5).map((s) => s.sectorName);
  const sectorList = listJoin(lead);

  const top = topSectors[0];
  const driver = topSubsectorPhrase(top);

  return [
    `${country.name}'s ${year} ${noun} economy is led by ${sectorList}.`,
    driver ? `${top.sectorName} is driven primarily by ${driver}.` : null,
    partnerPhrase(topPartners, flow),
    `Total mapped ${plural}: ${formatHeadline(totalExportsUsd * coverage.coverage)} of ${formatHeadline(totalExportsUsd)} reported (${(coverage.coverage * 100).toFixed(0)}% mapping coverage).`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** Deterministic top-partner sentence, e.g. "Its largest export destination is the United States (32%), ahead of Germany and the UK." */
function partnerPhrase(
  partners: CountryTradeResult["topPartners"],
  flow: CountryTradeResult["flow"],
): string | null {
  if (!partners || partners.length === 0) return null;
  const role = flow === "imports" ? "source" : "destination";
  const [first, ...rest] = partners;
  const firstPart = `Its largest ${role} is ${first.name} (${(first.share * 100).toFixed(0)}%)`;
  if (rest.length === 0) return `${firstPart}.`;
  return `${firstPart}, ahead of ${listJoin(rest.map((p) => p.name))}.`;
}

function listJoin(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function topSubsectorPhrase(sector: SectorRollup): string | null {
  const tops = sector.subsectors.slice(0, 3);
  if (tops.length === 0) return null;
  return listJoin(tops.map((s) => s.subsectorName.toLowerCase()));
}

function formatHeadline(value: number): string {
  if (value >= 1e12) return `$${(value / 1e12).toFixed(2)} trillion`;
  if (value >= 1e9) return `$${(value / 1e9).toFixed(1)} billion`;
  if (value >= 1e6) return `$${(value / 1e6).toFixed(0)} million`;
  return `$${value.toFixed(0)}`;
}

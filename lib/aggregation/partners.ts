import type { OecPartnerRecord } from "@/lib/oec/types";
import type { TradingPartner } from "@/types/domain";

export const TOP_N_PARTNERS = 5;

/**
 * Rank bilateral partner records into shares of the country's total trade for a flow.
 *
 * Returns the total across ALL partners (the honest denominator — nothing dropped) plus
 * the top-N partners by value. Callers decide how many to display; the total lets the UI
 * show "top 5 account for X% of exports".
 */
export function rankPartners(
  records: OecPartnerRecord[],
  countryName: (iso3: string) => string | undefined,
  n = TOP_N_PARTNERS,
): { totalUsd: number; partnerCount: number; partners: TradingPartner[] } {
  // Collapse any duplicate partner rows defensively (one flow should already be unique per partner).
  const byPartner = new Map<string, { name?: string; valueUsd: number }>();
  for (const r of records) {
    if (!r.partnerIso3) continue;
    const cur = byPartner.get(r.partnerIso3) ?? { name: r.partnerName, valueUsd: 0 };
    cur.valueUsd += r.tradeValueUsd;
    if (!cur.name && r.partnerName) cur.name = r.partnerName;
    byPartner.set(r.partnerIso3, cur);
  }

  const totalUsd = [...byPartner.values()].reduce((s, p) => s + p.valueUsd, 0);

  const partners: TradingPartner[] = [...byPartner.entries()]
    .map(([iso3, p]) => ({
      iso3,
      name: countryName(iso3) ?? p.name ?? iso3.toUpperCase(),
      valueUsd: p.valueUsd,
      share: totalUsd > 0 ? p.valueUsd / totalUsd : 0,
    }))
    .sort((a, b) => b.valueUsd - a.valueUsd)
    .slice(0, n);

  return { totalUsd, partnerCount: byPartner.size, partners };
}

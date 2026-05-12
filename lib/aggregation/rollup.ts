import type {
  MappedTradeRecord,
  SectorRollup,
  SubsectorRollup,
} from "@/types/domain";
import { getSector, getSubsector } from "@/lib/mapping/naicsToInternal";

/**
 * Roll mapped trade records up to subsector and sector totals.
 * Returns sectors sorted by value descending, with subsectors also sorted.
 */
export function rollupToSectors(records: MappedTradeRecord[]): SectorRollup[] {
  const subTotals = new Map<string, { sectorId: number; subsectorId: number; valueUsd: number }>();
  const sectorTotals = new Map<number, number>();
  let mappedTotal = 0;

  for (const r of records) {
    if (r.isUnmapped || r.sectorId == null || r.subsectorId == null) continue;
    const key = `${r.sectorId}:${r.subsectorId}`;
    const cur = subTotals.get(key) ?? {
      sectorId: r.sectorId,
      subsectorId: r.subsectorId,
      valueUsd: 0,
    };
    cur.valueUsd += r.valueUsd;
    subTotals.set(key, cur);

    sectorTotals.set(r.sectorId, (sectorTotals.get(r.sectorId) ?? 0) + r.valueUsd);
    mappedTotal += r.valueUsd;
  }

  const sectors: SectorRollup[] = [];
  for (const [sectorId, sectorValue] of sectorTotals) {
    const sector = getSector(sectorId);
    if (!sector) continue;

    const subs: SubsectorRollup[] = [];
    for (const sub of subTotals.values()) {
      if (sub.sectorId !== sectorId) continue;
      const meta = getSubsector(sub.sectorId, sub.subsectorId);
      if (!meta) continue;
      subs.push({
        sectorId,
        sectorName: sector.name,
        subsectorId: sub.subsectorId,
        subsectorName: meta.name,
        valueUsd: sub.valueUsd,
        share: sectorValue > 0 ? sub.valueUsd / sectorValue : 0,
      });
    }

    subs.sort((a, b) => b.valueUsd - a.valueUsd);

    sectors.push({
      sectorId,
      sectorName: sector.name,
      valueUsd: sectorValue,
      share: mappedTotal > 0 ? sectorValue / mappedTotal : 0,
      subsectors: subs,
    });
  }

  sectors.sort((a, b) => b.valueUsd - a.valueUsd);
  return sectors;
}

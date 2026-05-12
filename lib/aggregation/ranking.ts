import type { SectorRollup } from "@/types/domain";

export const TOP_N_SECTORS = 5;
export const TOP_N_SUBSECTORS_PER_SECTOR = 3;

export function topSectors(sectors: SectorRollup[], n = TOP_N_SECTORS): SectorRollup[] {
  return sectors.slice(0, n).map((s) => ({
    ...s,
    subsectors: s.subsectors.slice(0, TOP_N_SUBSECTORS_PER_SECTOR),
  }));
}

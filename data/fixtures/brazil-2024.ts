import type { CountryTradeResult } from "@/types/domain";

const TOTAL = 340_000_000_000; // ~$340B illustrative
const MAPPED = 295_000_000_000;
const COVERAGE = MAPPED / TOTAL;

export const brazil2024: CountryTradeResult = {
  country: { iso3: "bra", iso2: "BR", name: "Brazil", region: "Americas" },
  year: 2024,
  flow: "exports",
  totalExportsUsd: TOTAL,
  topSectors: [
    {
      sectorId: 1,
      sectorName: "Agriculture",
      valueUsd: 130_000_000_000,
      share: 130_000_000_000 / MAPPED,
      subsectors: [
        { sectorId: 1, sectorName: "Agriculture", subsectorId: 0, subsectorName: "Soya, Grains and Oilseeds", valueUsd: 70_000_000_000, share: 0.54 },
        { sectorId: 1, sectorName: "Agriculture", subsectorId: 0, subsectorName: "Beef and Animal Protein", valueUsd: 30_000_000_000, share: 0.23 },
        { sectorId: 1, sectorName: "Agriculture", subsectorId: 0, subsectorName: "Sugar and Coffee", valueUsd: 30_000_000_000, share: 0.23 },
      ],
    },
    {
      sectorId: 3,
      sectorName: "Energy, Mining and Renewables",
      valueUsd: 105_000_000_000,
      share: 105_000_000_000 / MAPPED,
      subsectors: [
        { sectorId: 3, sectorName: "Energy, Mining and Renewables", subsectorId: 0, subsectorName: "Iron Ore and Metal Ores", valueUsd: 55_000_000_000, share: 0.52 },
        { sectorId: 3, sectorName: "Energy, Mining and Renewables", subsectorId: 0, subsectorName: "Crude Petroleum", valueUsd: 40_000_000_000, share: 0.38 },
        { sectorId: 3, sectorName: "Energy, Mining and Renewables", subsectorId: 0, subsectorName: "Refined Fuels", valueUsd: 10_000_000_000, share: 0.10 },
      ],
    },
    {
      sectorId: 7,
      sectorName: "Manufacturing and Distribution",
      valueUsd: 35_000_000_000,
      share: 35_000_000_000 / MAPPED,
      subsectors: [
        { sectorId: 7, sectorName: "Manufacturing and Distribution", subsectorId: 0, subsectorName: "Industrial Machinery", valueUsd: 15_000_000_000, share: 0.43 },
        { sectorId: 7, sectorName: "Manufacturing and Distribution", subsectorId: 0, subsectorName: "Steel and Metals", valueUsd: 12_000_000_000, share: 0.34 },
        { sectorId: 7, sectorName: "Manufacturing and Distribution", subsectorId: 0, subsectorName: "Chemicals", valueUsd: 8_000_000_000, share: 0.23 },
      ],
    },
    {
      sectorId: 8,
      sectorName: "Transportation",
      valueUsd: 15_000_000_000,
      share: 15_000_000_000 / MAPPED,
      subsectors: [
        { sectorId: 8, sectorName: "Transportation", subsectorId: 0, subsectorName: "Commercial Aircraft", valueUsd: 8_000_000_000, share: 0.53 },
        { sectorId: 8, sectorName: "Transportation", subsectorId: 0, subsectorName: "Vehicles", valueUsd: 5_000_000_000, share: 0.33 },
        { sectorId: 8, sectorName: "Transportation", subsectorId: 0, subsectorName: "Auto Parts", valueUsd: 2_000_000_000, share: 0.13 },
      ],
    },
    {
      sectorId: 14,
      sectorName: "Retail",
      valueUsd: 10_000_000_000,
      share: 10_000_000_000 / MAPPED,
      subsectors: [
        { sectorId: 14, sectorName: "Retail", subsectorId: 0, subsectorName: "Food and Beverage", valueUsd: 6_000_000_000, share: 0.60 },
        { sectorId: 14, sectorName: "Retail", subsectorId: 0, subsectorName: "Consumer Goods", valueUsd: 3_000_000_000, share: 0.30 },
        { sectorId: 14, sectorName: "Retail", subsectorId: 0, subsectorName: "Apparel and Footwear", valueUsd: 1_000_000_000, share: 0.10 },
      ],
    },
  ],
  unmappedUsd: TOTAL - MAPPED,
  unmappedShare: (TOTAL - MAPPED) / TOTAL,
  coverage: {
    totalUsd: TOTAL,
    mappedUsd: MAPPED,
    unmappedHsUsd: 30_000_000_000,
    unmappedNaicsUsd: 15_000_000_000,
    coverage: COVERAGE,
  },
  provenance: {
    source: "fixture",
    fetchedAt: "2026-05-06",
    hsLevel: "HS6",
    taxonomyGeneratedAt: "2026-05-06",
    notes: "Illustrative Phase 1 fixture. Not authoritative.",
  },
};

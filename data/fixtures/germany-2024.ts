import type { CountryTradeResult } from "@/types/domain";

const TOTAL = 1_700_000_000_000; // ~$1.7T illustrative
const MAPPED = 1_530_000_000_000;
const COVERAGE = MAPPED / TOTAL;

export const germany2024: CountryTradeResult = {
  country: { iso3: "deu", iso2: "DE", name: "Germany", region: "Europe" },
  year: 2024,
  flow: "exports",
  totalExportsUsd: TOTAL,
  topSectors: [
    {
      sectorId: 7,
      sectorName: "Manufacturing and Distribution",
      valueUsd: 720_000_000_000,
      share: 720_000_000_000 / MAPPED,
      subsectors: [
        { sectorId: 7, sectorName: "Manufacturing and Distribution", subsectorId: 0, subsectorName: "Automotive", valueUsd: 380_000_000_000, share: 0.53 },
        { sectorId: 7, sectorName: "Manufacturing and Distribution", subsectorId: 0, subsectorName: "Industrial Machinery", valueUsd: 210_000_000_000, share: 0.29 },
        { sectorId: 7, sectorName: "Manufacturing and Distribution", subsectorId: 0, subsectorName: "Chemicals", valueUsd: 130_000_000_000, share: 0.18 },
      ],
    },
    {
      sectorId: 15,
      sectorName: "Technology and Telecommunications",
      valueUsd: 220_000_000_000,
      share: 220_000_000_000 / MAPPED,
      subsectors: [
        { sectorId: 15, sectorName: "Technology and Telecommunications", subsectorId: 0, subsectorName: "Electronic Components", valueUsd: 120_000_000_000, share: 0.55 },
        { sectorId: 15, sectorName: "Technology and Telecommunications", subsectorId: 0, subsectorName: "Industrial Electronics", valueUsd: 60_000_000_000, share: 0.27 },
        { sectorId: 15, sectorName: "Technology and Telecommunications", subsectorId: 0, subsectorName: "Telecommunications Equipment", valueUsd: 40_000_000_000, share: 0.18 },
      ],
    },
    {
      sectorId: 6,
      sectorName: "Life Sciences and Healthcare",
      valueUsd: 175_000_000_000,
      share: 175_000_000_000 / MAPPED,
      subsectors: [
        { sectorId: 6, sectorName: "Life Sciences and Healthcare", subsectorId: 0, subsectorName: "Pharmaceuticals", valueUsd: 130_000_000_000, share: 0.74 },
        { sectorId: 6, sectorName: "Life Sciences and Healthcare", subsectorId: 0, subsectorName: "Medical Devices", valueUsd: 35_000_000_000, share: 0.20 },
        { sectorId: 6, sectorName: "Life Sciences and Healthcare", subsectorId: 0, subsectorName: "Diagnostics", valueUsd: 10_000_000_000, share: 0.06 },
      ],
    },
    {
      sectorId: 8,
      sectorName: "Transportation",
      valueUsd: 240_000_000_000,
      share: 240_000_000_000 / MAPPED,
      subsectors: [
        { sectorId: 8, sectorName: "Transportation", subsectorId: 0, subsectorName: "Commercial Vehicles", valueUsd: 110_000_000_000, share: 0.46 },
        { sectorId: 8, sectorName: "Transportation", subsectorId: 0, subsectorName: "Aerospace", valueUsd: 75_000_000_000, share: 0.31 },
        { sectorId: 8, sectorName: "Transportation", subsectorId: 0, subsectorName: "Rail and Logistics Equipment", valueUsd: 55_000_000_000, share: 0.23 },
      ],
    },
    {
      sectorId: 14,
      sectorName: "Retail",
      valueUsd: 90_000_000_000,
      share: 90_000_000_000 / MAPPED,
      subsectors: [
        { sectorId: 14, sectorName: "Retail", subsectorId: 0, subsectorName: "Consumer Goods", valueUsd: 50_000_000_000, share: 0.56 },
        { sectorId: 14, sectorName: "Retail", subsectorId: 0, subsectorName: "Apparel and Footwear", valueUsd: 25_000_000_000, share: 0.28 },
        { sectorId: 14, sectorName: "Retail", subsectorId: 0, subsectorName: "Food and Beverage", valueUsd: 15_000_000_000, share: 0.16 },
      ],
    },
  ],
  unmappedUsd: TOTAL - MAPPED,
  unmappedShare: (TOTAL - MAPPED) / TOTAL,
  coverage: {
    totalUsd: TOTAL,
    mappedUsd: MAPPED,
    unmappedHsUsd: 120_000_000_000,
    unmappedNaicsUsd: 50_000_000_000,
    coverage: COVERAGE,
  },
  provenance: {
    source: "fixture",
    fetchedAt: "2026-05-06",
    hsLevel: "HS6",
    taxonomyGeneratedAt: "2026-05-06",
    notes: "Illustrative Phase 1 fixture. Not authoritative. Replace with real OEC pull in Phase 2.",
  },
};

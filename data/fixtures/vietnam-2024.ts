import type { CountryTradeResult } from "@/types/domain";

const TOTAL = 370_000_000_000; // ~$370B illustrative
const MAPPED = 332_000_000_000;
const COVERAGE = MAPPED / TOTAL;

export const vietnam2024: CountryTradeResult = {
  country: { iso3: "vnm", iso2: "VN", name: "Vietnam", region: "Asia" },
  year: 2024,
  flow: "exports",
  totalExportsUsd: TOTAL,
  topSectors: [
    {
      sectorId: 15,
      sectorName: "Technology and Telecommunications",
      valueUsd: 145_000_000_000,
      share: 145_000_000_000 / MAPPED,
      subsectors: [
        { sectorId: 15, sectorName: "Technology and Telecommunications", subsectorId: 0, subsectorName: "Mobile Devices and Phones", valueUsd: 65_000_000_000, share: 0.45 },
        { sectorId: 15, sectorName: "Technology and Telecommunications", subsectorId: 0, subsectorName: "Electronic Components", valueUsd: 50_000_000_000, share: 0.34 },
        { sectorId: 15, sectorName: "Technology and Telecommunications", subsectorId: 0, subsectorName: "Computer Equipment", valueUsd: 30_000_000_000, share: 0.21 },
      ],
    },
    {
      sectorId: 14,
      sectorName: "Retail",
      valueUsd: 90_000_000_000,
      share: 90_000_000_000 / MAPPED,
      subsectors: [
        { sectorId: 14, sectorName: "Retail", subsectorId: 0, subsectorName: "Apparel and Textiles", valueUsd: 45_000_000_000, share: 0.50 },
        { sectorId: 14, sectorName: "Retail", subsectorId: 0, subsectorName: "Footwear", valueUsd: 25_000_000_000, share: 0.28 },
        { sectorId: 14, sectorName: "Retail", subsectorId: 0, subsectorName: "Furniture and Home Goods", valueUsd: 20_000_000_000, share: 0.22 },
      ],
    },
    {
      sectorId: 1,
      sectorName: "Agriculture",
      valueUsd: 38_000_000_000,
      share: 38_000_000_000 / MAPPED,
      subsectors: [
        { sectorId: 1, sectorName: "Agriculture", subsectorId: 0, subsectorName: "Aquaculture and Fishing", valueUsd: 15_000_000_000, share: 0.39 },
        { sectorId: 1, sectorName: "Agriculture", subsectorId: 0, subsectorName: "Coffee and Cashews", valueUsd: 13_000_000_000, share: 0.34 },
        { sectorId: 1, sectorName: "Agriculture", subsectorId: 0, subsectorName: "Rice and Grains", valueUsd: 10_000_000_000, share: 0.27 },
      ],
    },
    {
      sectorId: 7,
      sectorName: "Manufacturing and Distribution",
      valueUsd: 35_000_000_000,
      share: 35_000_000_000 / MAPPED,
      subsectors: [
        { sectorId: 7, sectorName: "Manufacturing and Distribution", subsectorId: 0, subsectorName: "Industrial Machinery", valueUsd: 14_000_000_000, share: 0.40 },
        { sectorId: 7, sectorName: "Manufacturing and Distribution", subsectorId: 0, subsectorName: "Steel and Metals", valueUsd: 12_000_000_000, share: 0.34 },
        { sectorId: 7, sectorName: "Manufacturing and Distribution", subsectorId: 0, subsectorName: "Chemicals", valueUsd: 9_000_000_000, share: 0.26 },
      ],
    },
    {
      sectorId: 8,
      sectorName: "Transportation",
      valueUsd: 24_000_000_000,
      share: 24_000_000_000 / MAPPED,
      subsectors: [
        { sectorId: 8, sectorName: "Transportation", subsectorId: 0, subsectorName: "Auto Parts", valueUsd: 12_000_000_000, share: 0.50 },
        { sectorId: 8, sectorName: "Transportation", subsectorId: 0, subsectorName: "Vehicles", valueUsd: 8_000_000_000, share: 0.33 },
        { sectorId: 8, sectorName: "Transportation", subsectorId: 0, subsectorName: "Logistics Equipment", valueUsd: 4_000_000_000, share: 0.17 },
      ],
    },
  ],
  unmappedUsd: TOTAL - MAPPED,
  unmappedShare: (TOTAL - MAPPED) / TOTAL,
  coverage: {
    totalUsd: TOTAL,
    mappedUsd: MAPPED,
    unmappedHsUsd: 25_000_000_000,
    unmappedNaicsUsd: 13_000_000_000,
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

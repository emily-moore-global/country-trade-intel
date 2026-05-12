// Export the joined HS6 -> NAICS6 -> Moore Global mapping as CSVs that an
// analyst can open in Excel for verification.
//
// Outputs (written to data/exports/):
//   - mgnl-naics-mapping.csv         every NAICS6 row in the MGNL taxonomy
//   - mgnl-sector-summary.csv         sector-level NAICS row count + share
//   - hs-naics-placeholder.csv        the Phase 1 illustrative HS->NAICS concordance
//   - hs-to-mgnl-joined.csv           the full pipeline as it stands today
//                                     (HS6 -> NAICS6 -> Moore Global) for any HS6
//                                     present in the placeholder concordance
//
// Usage:  node scripts/export-mapping.mjs
//
// All CSVs are UTF-8 with a header row, comma-delimited, fields containing
// commas / quotes / newlines are double-quoted with embedded quotes doubled.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const taxonomy = JSON.parse(
  readFileSync(resolve("data/mgnl-sector-taxonomy.json"), "utf-8"),
);

// Phase 1 placeholder concordance — kept inline so the export is reproducible
// without TypeScript compilation. Keep this in sync with lib/mapping/hsToNaics.ts.
const HS_TO_NAICS = [
  { hs6: "870321", hsLabel: "Passenger vehicles, spark-ignition <=1500cc", naics6: "336110", weight: 1.0 },
  { hs6: "870322", hsLabel: "Passenger vehicles, spark-ignition 1500-3000cc", naics6: "336110", weight: 1.0 },
  { hs6: "870323", hsLabel: "Passenger vehicles, spark-ignition >3000cc", naics6: "336110", weight: 1.0 },
  { hs6: "870324", hsLabel: "Passenger vehicles, compression-ignition", naics6: "336110", weight: 1.0 },
  { hs6: "870829", hsLabel: "Vehicle body parts and accessories", naics6: "336390", weight: 1.0 },
  { hs6: "870839", hsLabel: "Vehicle brake parts", naics6: "336340", weight: 1.0 },
  { hs6: "300490", hsLabel: "Medicaments, packaged for retail sale", naics6: "325412", weight: 1.0 },
  { hs6: "300210", hsLabel: "Antisera and other blood fractions", naics6: "325414", weight: 1.0 },
  { hs6: "270900", hsLabel: "Petroleum oils, crude", naics6: "211120", weight: 1.0 },
  { hs6: "271019", hsLabel: "Petroleum oils, refined (other)", naics6: "324110", weight: 1.0 },
];

mkdirSync(resolve("data/exports"), { recursive: true });

// 1. Full NAICS6 -> Moore Global mapping
const naicsRows = [
  ["naics6", "naics_title", "sector_id", "sector_name", "subsector_id", "subsector_name", "nace_code", "nace_description"],
  ...taxonomy.naicsToInternal.map((r) => {
    const sector = taxonomy.sectors.find((s) => s.id === r.sectorId);
    const subsector = taxonomy.subsectors.find(
      (ss) => ss.sectorId === r.sectorId && ss.subsectorId === r.subsectorId,
    );
    return [
      r.naics6,
      r.naicsTitle ?? "",
      r.sectorId,
      sector?.name ?? "",
      r.subsectorId,
      subsector?.name ?? "",
      r.naceCode ?? "",
      r.naceDescription ?? "",
    ];
  }),
];
writeCsv("data/exports/mgnl-naics-mapping.csv", naicsRows);

// 2. Sector summary
const naicsBySector = new Map();
for (const r of taxonomy.naicsToInternal) {
  naicsBySector.set(r.sectorId, (naicsBySector.get(r.sectorId) ?? 0) + 1);
}
const total = taxonomy.naicsToInternal.length;
const sectorSummary = [
  ["sector_id", "sector_name", "naics_row_count", "share_of_taxonomy"],
  ...taxonomy.sectors
    .map((s) => [s.id, s.name, naicsBySector.get(s.id) ?? 0, ((naicsBySector.get(s.id) ?? 0) / total).toFixed(4)])
    .sort((a, b) => Number(b[2]) - Number(a[2])),
];
writeCsv("data/exports/mgnl-sector-summary.csv", sectorSummary);

// 3. Phase 1 placeholder HS->NAICS concordance
const hsRows = [
  ["hs6", "hs_label", "naics6", "weight"],
  ...HS_TO_NAICS.map((r) => [r.hs6, r.hsLabel, r.naics6, r.weight]),
];
writeCsv("data/exports/hs-naics-placeholder.csv", hsRows);

// 4. End-to-end joined view (HS -> NAICS -> Moore Global) for the placeholder concordance
const naicsIndex = new Map(taxonomy.naicsToInternal.map((r) => [r.naics6, r]));
const sectorById = new Map(taxonomy.sectors.map((s) => [s.id, s]));
const subsectorByKey = new Map(
  taxonomy.subsectors.map((ss) => [`${ss.sectorId}:${ss.subsectorId}`, ss]),
);

const joinedRows = [
  ["hs6", "hs_label", "naics6", "naics_title", "sector_id", "sector_name", "subsector_id", "subsector_name", "weight", "status"],
  ...HS_TO_NAICS.map((link) => {
    const internal = naicsIndex.get(link.naics6);
    if (!internal) {
      return [link.hs6, link.hsLabel, link.naics6, "", "", "", "", "", link.weight, "naics_not_in_mgnl"];
    }
    const sector = sectorById.get(internal.sectorId);
    const subsector = subsectorByKey.get(`${internal.sectorId}:${internal.subsectorId}`);
    return [
      link.hs6,
      link.hsLabel,
      link.naics6,
      internal.naicsTitle,
      internal.sectorId,
      sector?.name ?? "",
      internal.subsectorId,
      subsector?.name ?? "",
      link.weight,
      "ok",
    ];
  }),
];
writeCsv("data/exports/hs-to-mgnl-joined.csv", joinedRows);

console.log("Wrote:");
console.log("  data/exports/mgnl-naics-mapping.csv         ", taxonomy.naicsToInternal.length, "NAICS6 rows");
console.log("  data/exports/mgnl-sector-summary.csv        ", taxonomy.sectors.length, "sectors");
console.log("  data/exports/hs-naics-placeholder.csv       ", HS_TO_NAICS.length, "HS6 rows");
console.log("  data/exports/hs-to-mgnl-joined.csv          ", HS_TO_NAICS.length, "joined rows");

// ----- helpers -----
function writeCsv(relPath, rows) {
  const lines = rows.map((row) => row.map(csvEscape).join(","));
  writeFileSync(resolve(relPath), lines.join("\n") + "\n", "utf-8");
}

function csvEscape(field) {
  if (field == null) return "";
  const s = String(field);
  if (s.includes(",") || s.includes('"') || s.includes("\n") || s.includes("\r")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

#!/usr/bin/env python3
"""
Build data/hs-naics-concordance.csv from the US Census Bureau Foreign Trade
concordance files, bridged to NAICS 2022 vintage to match the MGNL taxonomy.

Inputs (downloaded into data/sources/):
  - impconcord22.xlsx   HTSUSA (10-digit imports) -> NAICS 2017
  - expconcord22.xlsx   Schedule B (10-digit exports) -> NAICS 2017
  - naics_2017_to_2022.xlsx   NAICS 2017 -> NAICS 2022 bridge

Output:
  - data/hs-naics-concordance.csv   columns: hs6, naics6, weight

Method:
  1. Truncate every 10-digit HTS/SB code to its first 6 digits -> HS6.
  2. Union the import and export concordances.
  3. Apply the bridge: each NAICS 2017 code -> one or more NAICS 2022 codes.
     When a 2017 code maps to multiple 2022 codes (splits), the weight is
     divided equally across them.
  4. For each HS6, group by NAICS6_2022 and assign weight = (count of 10-digit
     children pointing to that NAICS) / (total 10-digit children for that HS6),
     adjusted by any bridge splits.

Re-run after Census updates the concordance:
    python scripts/build-concordance.py
"""

import csv
from collections import defaultdict
from openpyxl import load_workbook
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCES = ROOT / "data" / "sources"
OUT_PATH = ROOT / "data" / "hs-naics-concordance.csv"


def load_bridge() -> dict[str, list[str]]:
    """Return {naics_2017: [naics_2022, ...]} from the Census bridge file."""
    wb = load_workbook(SOURCES / "naics_2017_to_2022.xlsx", read_only=True, data_only=True)
    ws = wb["2017 to 2022 NAICS U.S."]
    bridge: dict[str, list[str]] = defaultdict(list)
    # Header row is row 3; data starts row 4.
    for i, row in enumerate(ws.iter_rows(values_only=True), start=1):
        if i < 4:
            continue
        n17, _t17, n22, _t22 = row[0], row[1], row[2], row[3]
        if n17 is None or n22 is None:
            continue
        n17_s = str(int(n17)) if isinstance(n17, (int, float)) else str(n17).strip()
        n22_s = str(int(n22)) if isinstance(n22, (int, float)) else str(n22).strip()
        # Skip non-6-digit codes (the bridge contains 2/3/4/5/6-digit aggregations too).
        if len(n17_s) != 6 or len(n22_s) != 6:
            continue
        if n22_s not in bridge[n17_s]:
            bridge[n17_s].append(n22_s)
    return dict(bridge)


def load_concord(filename: str) -> list[tuple[str, str]]:
    """Return list of (hs6, naics_2017) from a Census concord file."""
    wb = load_workbook(SOURCES / filename, read_only=True, data_only=True)
    ws = wb.active
    pairs: list[tuple[str, str]] = []
    for i, row in enumerate(ws.iter_rows(values_only=True), start=1):
        if i == 1:
            continue  # header
        commodity, _desc, _abbr, _u1, _u2, _sitc, _eu, naics, *_ = row
        if commodity is None or naics is None:
            continue
        c = str(commodity).strip()
        n = str(naics).strip()
        if len(c) < 6 or len(n) != 6 or not n.isdigit():
            continue
        hs6 = c[:6]
        pairs.append((hs6, n))
    return pairs


def main() -> None:
    print("Loading bridge NAICS 2017 -> 2022 …")
    bridge = load_bridge()
    print(f"  bridge entries: {len(bridge)} (NAICS 2017 codes)")
    splits = {k: v for k, v in bridge.items() if len(v) > 1}
    print(f"  NAICS 2017 codes that split into 2+ 2022 codes: {len(splits)}")

    print("\nLoading Census import concordance (HTSUSA -> NAICS 2017) …")
    imp_pairs = load_concord("impconcord22.xlsx")
    print(f"  10-digit HTS rows: {len(imp_pairs)}")
    imp_hs6 = {p[0] for p in imp_pairs}
    print(f"  distinct HS6 codes (imports): {len(imp_hs6)}")

    print("\nLoading Census export concordance (Schedule B -> NAICS 2017) …")
    exp_pairs = load_concord("expconcord22.xlsx")
    print(f"  10-digit SB rows: {len(exp_pairs)}")
    exp_hs6 = {p[0] for p in exp_pairs}
    print(f"  distinct HS6 codes (exports): {len(exp_hs6)}")

    # Combine, applying the 2017->2022 bridge.
    # We count how many 10-digit children of each HS6 point to each 2022 NAICS6.
    # When a 2017 code splits into multiple 2022 codes, the count is divided
    # equally — that's the best we can do without product-level data.
    hs6_to_naics_count: dict[tuple[str, str], float] = defaultdict(float)
    hs6_total_count: dict[str, float] = defaultdict(float)
    naics_unbridged: set[str] = set()

    for pairs in (imp_pairs, exp_pairs):
        for hs6, n2017 in pairs:
            n2022_list = bridge.get(n2017)
            if not n2022_list:
                # Unchanged code — fall back to using the 2017 value as 2022.
                # (For codes not in the bridge file, this is the safe assumption.)
                n2022_list = [n2017]
                naics_unbridged.add(n2017)
            portion = 1.0 / len(n2022_list)
            for n2022 in n2022_list:
                hs6_to_naics_count[(hs6, n2022)] += portion
            hs6_total_count[hs6] += 1

    # Compute weight as share of HS6's 10-digit children going to that NAICS.
    rows: list[dict[str, str]] = []
    for (hs6, naics6), count in hs6_to_naics_count.items():
        total = hs6_total_count[hs6]
        weight = count / total if total else 0.0
        rows.append({"hs6": hs6, "naics6": naics6, "weight": f"{weight:.6f}"})

    rows.sort(key=lambda r: (r["hs6"], r["naics6"]))

    print(f"\nConcordance summary:")
    print(f"  distinct HS6 codes covered: {len(hs6_total_count)}")
    print(f"  total (HS6, NAICS6) rows:   {len(rows)}")
    print(f"  NAICS 2017 codes not in bridge (treated as unchanged): {len(naics_unbridged)}")

    # Sanity-check: 336110 should now exist (post-bridge); 336111 should not.
    naics_set = {r["naics6"] for r in rows}
    print(f"\nVintage check:")
    print(f"  336110 (NAICS 2022 Automobile/Light Duty) present: {'336110' in naics_set}")
    print(f"  336111 (NAICS 2017 Automobile)            present: {'336111' in naics_set}")
    print(f"  336112 (NAICS 2017 Light Truck/SUV)       present: {'336112' in naics_set}")

    # Write CSV with a clear comment header.
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUT_PATH.open("w", encoding="utf-8", newline="") as f:
        f.write("# HS6 -> NAICS6 (NAICS 2022 vintage) concordance.\n")
        f.write("# Built by scripts/build-concordance.py from US Census Bureau foreign-trade\n")
        f.write("# concordance files (imp+exp), bridged via the 2017->2022 NAICS concordance.\n")
        f.write("# Weight is the share of the HS6's 10-digit children attributed to this NAICS6.\n")
        f.write("# Re-run: python scripts/build-concordance.py\n")
        writer = csv.DictWriter(f, fieldnames=["hs6", "naics6", "weight"])
        writer.writeheader()
        writer.writerows(rows)

    print(f"\nWrote {OUT_PATH}")
    print(f"  {len(rows)} rows, covering {len(hs6_total_count)} HS6 codes")


if __name__ == "__main__":
    main()

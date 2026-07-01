import type { OecTradeRecord } from "@/lib/oec/types";
import type { ProductNode } from "@/types/domain";

/**
 * Build the native HS product hierarchy (Section → HS2 → HS4 → HS6) from OEC records
 * that were fetched with parents enabled (so each row carries its Section / HS2 / HS4
 * labels). Each node reports its value and its share of its parent's value.
 *
 * To keep the payload bounded and the UI browsable, only the top-N children are kept at
 * each level; the remainder is rolled into a single "Other (k more)" node so no trade
 * value is silently dropped (design rule: every dollar stays visible).
 *
 * Node `code` carries the HS code for functionality (e.g. product→destinations lookup);
 * the UI renders `label` only — HS codes never surface in the default view.
 */
export const PRODUCT_TREE_TOP_N = 10;

interface Agg {
  code: string;
  label: string;
  valueUsd: number;
  children: Map<string, Agg>;
}

function child(map: Map<string, Agg>, key: string, code: string, label: string): Agg {
  let a = map.get(key);
  if (!a) {
    a = { code, label, valueUsd: 0, children: new Map() };
    map.set(key, a);
  }
  if ((!a.label || a.label === a.code) && label) a.label = label;
  return a;
}

export function buildProductTree(
  records: OecTradeRecord[],
  topN = PRODUCT_TREE_TOP_N,
): ProductNode[] {
  const roots = new Map<string, Agg>();

  for (const r of records) {
    const v = r.tradeValueUsd || 0;
    if (v <= 0) continue;

    const sectionLabel = r.sectionLabel ?? "Unclassified";
    const sec = child(roots, sectionLabel, "", sectionLabel);
    sec.valueUsd += v;

    if (!r.hs2Code) continue;
    const h2 = child(sec.children, r.hs2Code, r.hs2Code, r.hs2Label ?? r.hs2Code);
    h2.valueUsd += v;

    if (!r.hs4Code) continue;
    const h4 = child(h2.children, r.hs4Code, r.hs4Code, r.hs4Label ?? r.hs4Code);
    h4.valueUsd += v;

    const h6 = child(h4.children, r.hsCode, r.hsCode, r.hsLabel ?? r.hsCode);
    h6.valueUsd += v;
  }

  const total = [...roots.values()].reduce((s, a) => s + a.valueUsd, 0);
  return toNodes(roots, total, topN);
}

function toNodes(map: Map<string, Agg>, parentTotal: number, topN: number): ProductNode[] {
  const all = [...map.values()].sort((a, b) => b.valueUsd - a.valueUsd);
  const kept = all.slice(0, topN);
  const rest = all.slice(topN);

  const nodes: ProductNode[] = kept.map((a) => ({
    code: a.code,
    label: a.label,
    valueUsd: a.valueUsd,
    share: parentTotal > 0 ? a.valueUsd / parentTotal : 0,
    children: a.children.size > 0 ? toNodes(a.children, a.valueUsd, topN) : undefined,
  }));

  if (rest.length > 0) {
    const restVal = rest.reduce((s, a) => s + a.valueUsd, 0);
    nodes.push({
      code: "",
      label: `Other (${rest.length} more)`,
      valueUsd: restVal,
      share: parentTotal > 0 ? restVal / parentTotal : 0,
    });
  }

  return nodes;
}

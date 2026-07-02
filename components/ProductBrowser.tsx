"use client";

import { useState } from "react";
import type { ProductNode, TradeFlow } from "@/types/domain";
import { cn, formatPercent, flowNoun } from "@/lib/utils/cn";
import { Money } from "@/components/Money";
import type { SelectProduct } from "@/components/SubsectorDrilldown";

/**
 * Native product-category browser body: drill from broad HS Sections down to specific
 * products (Section → HS2 → HS4 → HS6), by English label. HS codes are never shown here —
 * they live in the Advanced panel. Shares are of the parent node's value; an "Other (k more)"
 * node at each level keeps every dollar visible. Clicking a specific product (an HS6 leaf)
 * opens the detail drawer with that product's destinations/origins.
 *
 * Renders bare (no Card) — the parent `Products` card supplies the frame + tabs.
 */
export function ProductBrowser({
  tree,
  flow,
  onSelectProduct,
}: {
  tree: ProductNode[] | undefined;
  flow: TradeFlow;
  onSelectProduct?: SelectProduct;
}) {
  const noun = flowNoun(flow);
  return (
    <div>
      <p className="mb-3 text-sm text-slate-600">
        Browse {noun} from broad categories down to specific products. Click a product to see its
        top {flow === "imports" ? "origins" : "destinations"}.
      </p>
      {tree && tree.length > 0 ? (
        <ul className="space-y-1">
          {tree.map((node, i) => (
            <TreeRow key={`${node.label}-${i}`} node={node} depth={0} onSelectProduct={onSelectProduct} />
          ))}
        </ul>
      ) : (
        <p className="py-6 text-center text-sm text-slate-500">
          No product breakdown available for this country.
        </p>
      )}
    </div>
  );
}

function TreeRow({
  node,
  depth,
  onSelectProduct,
}: {
  node: ProductNode;
  depth: number;
  onSelectProduct?: SelectProduct;
}) {
  const [open, setOpen] = useState(false);
  const hasChildren = !!node.children && node.children.length > 0;
  const isOther = node.code === "" && node.label.startsWith("Other (");
  // A leaf with a real HS6 code is a selectable product; branch nodes expand/collapse.
  const isProduct = !hasChildren && node.code !== "";
  const clickable = hasChildren || (isProduct && !!onSelectProduct);

  return (
    <li>
      <button
        type="button"
        onClick={() => {
          if (hasChildren) setOpen(!open);
          else if (isProduct) onSelectProduct?.(node.code, node.label);
        }}
        className={cn(
          "flex w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left text-sm",
          clickable ? "hover:bg-slate-50" : "cursor-default",
          isOther && "text-slate-400 italic",
          isProduct && onSelectProduct && "hover:text-slate-900",
        )}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        aria-expanded={hasChildren ? open : undefined}
        disabled={!clickable}
        title={isProduct && onSelectProduct ? "View top destinations for this product" : undefined}
      >
        <span className="flex items-center gap-1.5">
          {hasChildren ? (
            <span className="w-3 text-xs text-slate-400">{open ? "▾" : "▸"}</span>
          ) : (
            <span className="w-3" />
          )}
          <span className={cn(depth === 0 ? "font-medium text-slate-900" : "text-slate-700")}>
            {node.label}
          </span>
        </span>
        <span className="shrink-0 text-slate-500">
          <Money value={node.valueUsd} />
          <span className="ml-2 text-slate-400">{formatPercent(node.share, 0)}</span>
        </span>
      </button>
      {open && hasChildren && (
        <ul className="space-y-0.5">
          {node.children!.map((c, i) => (
            <TreeRow key={`${c.label}-${i}`} node={c} depth={depth + 1} onSelectProduct={onSelectProduct} />
          ))}
        </ul>
      )}
    </li>
  );
}

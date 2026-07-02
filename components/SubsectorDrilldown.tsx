"use client";

import { useState } from "react";
import type { CountryTradeResult, SubsectorRollup } from "@/types/domain";
import { cn, formatPercent } from "@/lib/utils/cn";
import { Money } from "@/components/Money";

export type SelectProduct = (hs6: string, label: string) => void;

/**
 * Moore Global drilldown body: Sector → Subsector → leading products.
 * The third level shows the top product *labels* within each subsector (from the live HS
 * data); HS codes stay in the Advanced panel per the design rules. Clicking a product opens
 * the detail drawer with that product's destinations/origins.
 *
 * Renders bare (no Card) — the parent `Products` card supplies the frame + tabs.
 */
export function SubsectorDrilldown({
  result,
  onSelectProduct,
}: {
  result: CountryTradeResult;
  onSelectProduct?: SelectProduct;
}) {
  const sectors = result.topSectors.slice(0, 5);
  const [expanded, setExpanded] = useState<number | null>(sectors[0]?.sectorId ?? null);

  if (sectors.length === 0) {
    return <p className="py-6 text-center text-sm text-slate-500">No mapped sectors for this country.</p>;
  }

  return (
    <div className="space-y-2">
      {sectors.map((s) => {
        const isOpen = expanded === s.sectorId;
        return (
          <div key={s.sectorId} className="rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setExpanded(isOpen ? null : s.sectorId)}
              className={cn(
                "flex w-full items-center justify-between px-4 py-3 text-left",
                isOpen && "border-b border-slate-200 bg-slate-50/50",
              )}
              aria-expanded={isOpen}
            >
              <span className="font-medium text-slate-900">{s.sectorName}</span>
              <span className="text-sm text-slate-500">
                <Money value={s.valueUsd} /> · {formatPercent(s.share, 0)}
              </span>
            </button>
            {isOpen && (
              <ul className="divide-y divide-slate-100">
                {s.subsectors.map((sub) => (
                  <SubsectorRow
                    key={`${sub.subsectorId}-${sub.subsectorName}`}
                    sub={sub}
                    onSelectProduct={onSelectProduct}
                  />
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

function SubsectorRow({
  sub,
  onSelectProduct,
}: {
  sub: SubsectorRollup;
  onSelectProduct?: SelectProduct;
}) {
  const [open, setOpen] = useState(false);
  const products = sub.topHs ?? [];
  const canExpand = products.length > 0;

  return (
    <li className="px-4 py-2.5 text-sm">
      <button
        type="button"
        onClick={() => canExpand && setOpen(!open)}
        className={cn("flex w-full items-center justify-between text-left", canExpand && "cursor-pointer")}
        aria-expanded={open}
        disabled={!canExpand}
      >
        <span className="flex items-center gap-1.5 text-slate-700">
          {canExpand && <span className="text-xs text-slate-400">{open ? "▾" : "▸"}</span>}
          {sub.subsectorName}
        </span>
        <span className="text-slate-500">
          <Money value={sub.valueUsd} />
          <span className="ml-2 text-slate-400">{formatPercent(sub.share, 0)}</span>
        </span>
      </button>
      {open && canExpand && (
        <ul className="mt-2 space-y-1 border-l-2 border-slate-100 pl-4">
          {products.map((p) => (
            <li key={p.hs6}>
              <button
                type="button"
                onClick={() => onSelectProduct?.(p.hs6, p.hsLabel ?? "Unlabelled product")}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded px-1.5 py-1 text-left text-xs text-slate-600",
                  onSelectProduct && "hover:bg-slate-50 hover:text-slate-900",
                )}
                disabled={!onSelectProduct}
                title={onSelectProduct ? "View top destinations for this product" : undefined}
              >
                {/* Product label only — HS code lives in the Advanced panel. */}
                <span>{p.hsLabel ?? "Unlabelled product"}</span>
                <Money value={p.valueUsd} className="shrink-0 text-slate-500" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

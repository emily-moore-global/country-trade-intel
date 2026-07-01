"use client";

import type { TradeFlow } from "@/types/domain";
import { cn } from "@/lib/utils/cn";

/**
 * Exports / Imports segmented toggle. Drives the whole dashboard (sectors, products,
 * partners) for the selected country. Year stays fixed at 2024 (MVP) — this is a flow
 * switch, not a year selector.
 */
export function FlowToggle({
  flow,
  onChange,
}: {
  flow: TradeFlow;
  onChange: (flow: TradeFlow) => void;
}) {
  const options: { value: TradeFlow; label: string }[] = [
    { value: "exports", label: "Exports" },
    { value: "imports", label: "Imports" },
  ];
  return (
    <div
      role="group"
      aria-label="Trade flow"
      className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-0.5"
    >
      {options.map((o) => {
        const active = o.value === flow;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-medium transition-colors",
              active ? "bg-[#00aeef] text-white shadow-sm" : "text-slate-600 hover:text-slate-900",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

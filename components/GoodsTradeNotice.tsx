"use client";

import { useState } from "react";

/**
 * Phase 1 honesty reframe: makes clear, without opening the methodology drawer, that the
 * profile is merchandise (goods) trade only. Persistent one-line banner + an expandable
 * list of the key caveats (services excluded, gross not value-added, re-export hubs inflated,
 * latest-year provisional). Services and domestic-structure layers land in later phases.
 */
export function GoodsTradeNotice() {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-sm border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
      <div className="flex items-start justify-between gap-3">
        <p>
          <span className="font-semibold">Goods trade only.</span> Shows merchandise (goods) trade —
          services and domestic-only sectors (e.g. finance, healthcare, construction) are not
          included.
        </p>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="shrink-0 rounded-sm border border-amber-300 px-2 py-0.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
          aria-expanded={open}
        >
          {open ? "Hide" : "Why?"}
        </button>
      </div>
      {open && (
        <ul className="mt-2 list-disc space-y-1 border-t border-amber-200 pl-5 pt-2 text-xs text-amber-800">
          <li>
            <span className="font-medium">Services excluded.</span> Finance, professional services,
            IT, tourism and other services are not in this data (added in a later phase).
          </li>
          <li>
            <span className="font-medium">Gross, not value-added.</span> Figures are gross trade
            flows, so assembly/re-processing can be double-counted.
          </li>
          <li>
            <span className="font-medium">Re-export hubs look inflated.</span> Countries like the
            Netherlands, Singapore, Hong Kong and the UAE show flows that pass through them.
          </li>
          <li>
            <span className="font-medium">Latest year is provisional.</span> The most recent year&rsquo;s
            figures may be revised.
          </li>
        </ul>
      )}
    </div>
  );
}

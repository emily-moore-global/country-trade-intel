"use client";

import { useState } from "react";
import type { CountryTradeResult, TradeFlow } from "@/types/domain";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { cn } from "@/lib/utils/cn";
import { SubsectorDrilldown } from "@/components/SubsectorDrilldown";
import { ProductBrowser } from "@/components/ProductBrowser";
import { ProductDetailDrawer, type SelectedProduct } from "@/components/ProductDetailDrawer";

type Tab = "sector" | "category";

/**
 * Unified Products card. Two tabs share one frame so only one tree is visible at a time
 * (keeps the page from stacking two deep accordions):
 *   - "By Moore Global sector": Sector → Subsector → products
 *   - "By product category":    Section → HS2 → HS4 → HS6 (native HS hierarchy)
 * Clicking a specific product in either tab opens a detail drawer with that product's
 * destinations/origins — so per-product partners never become a deeper accordion level.
 */
export function Products({
  result,
  iso3,
  flow,
}: {
  result: CountryTradeResult;
  iso3: string;
  flow: TradeFlow;
}) {
  const [tab, setTab] = useState<Tab>("sector");
  const [selected, setSelected] = useState<SelectedProduct | null>(null);
  const onSelectProduct = (hs6: string, label: string) => setSelected({ hs6, label });

  const tabs: { value: Tab; label: string }[] = [
    { value: "sector", label: "By Moore Global sector" },
    { value: "category", label: "By product category" },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle>Products</CardTitle>
        <div
          role="tablist"
          aria-label="Product view"
          className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-0.5"
        >
          {tabs.map((t) => {
            const active = t.value === tab;
            return (
              <button
                key={t.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.value)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                  active ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900",
                )}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </CardHeader>
      <CardBody>
        {tab === "sector" ? (
          <SubsectorDrilldown result={result} onSelectProduct={onSelectProduct} />
        ) : (
          <ProductBrowser tree={result.productTree} flow={flow} onSelectProduct={onSelectProduct} />
        )}
      </CardBody>

      <ProductDetailDrawer
        iso3={iso3}
        flow={flow}
        product={selected}
        onClose={() => setSelected(null)}
      />
    </Card>
  );
}

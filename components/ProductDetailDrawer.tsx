"use client";

import { useEffect, useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { Money } from "@/components/Money";
import { fetchProductPartners, type PartnerResponse } from "@/lib/api/country";
import { formatPercent, partnerRoleLabel, type Flow } from "@/lib/utils/cn";

export interface SelectedProduct {
  hs6: string;
  label: string;
}

/**
 * Detail drawer for a single product: shows its top destinations (exports) or origins
 * (imports), fetched on demand from /api/country/[iso3]/product/[hs6]/partners. Keeps the
 * product trees shallow — the partner breakdown lives here, not as a deeper accordion level.
 */
export function ProductDetailDrawer({
  iso3,
  flow,
  product,
  onClose,
}: {
  iso3: string;
  flow: Flow;
  product: SelectedProduct | null;
  onClose: () => void;
}) {
  type DrawerState =
    | { kind: "idle" }
    | { kind: "ready"; key: string; data: PartnerResponse }
    | { kind: "error"; key: string; message: string };
  const [state, setState] = useState<DrawerState>({ kind: "idle" });

  const hs6 = product?.hs6;
  const key = hs6 ? `${iso3}:${hs6}:${flow}` : null;

  useEffect(() => {
    if (!hs6 || !key) return;
    const controller = new AbortController();
    fetchProductPartners(iso3, hs6, flow, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ kind: "ready", key, data });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setState({ kind: "error", key, message: err instanceof Error ? err.message : "Unknown error" });
      });
    return () => controller.abort();
  }, [iso3, hs6, flow, key]);

  // Derive the view: loading whenever the stored result isn't for the current product/flow.
  const view =
    !product
      ? ({ kind: "idle" } as const)
      : (state.kind === "ready" || state.kind === "error") && state.key === key
        ? state
        : ({ kind: "loading" } as const);

  const role = partnerRoleLabel(flow);

  return (
    <Sheet open={!!product} onClose={onClose} title={product?.label ?? "Product detail"}>
      {!product ? null : (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Top {role} for this product in 2024 ({flow === "imports" ? "import origins" : "export destinations"}).
          </p>

          {view.kind === "loading" && (
            <p className="py-6 text-center text-sm text-slate-500">Loading {role}…</p>
          )}
          {view.kind === "error" && (
            <p className="py-6 text-center text-sm text-slate-500">
              Could not load {role} for this product ({view.message}).
            </p>
          )}
          {view.kind === "ready" && <ProductPartnerList data={view.data} />}
        </div>
      )}
    </Sheet>
  );
}

function ProductPartnerList({ data }: { data: PartnerResponse }) {
  const top = data.partners;
  if (top.length === 0) {
    return <p className="py-6 text-center text-sm text-slate-500">No partner data for this product.</p>;
  }
  const topShare = top.reduce((s, p) => s + p.share, 0);
  const max = top.reduce((m, p) => Math.max(m, p.valueUsd), 0);

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">
        <Money value={data.totalUsd} /> across {data.partnerCount} partners · top {top.length} ={" "}
        {formatPercent(topShare, 0)}
      </p>
      <ol className="space-y-2.5">
        {top.map((p, idx) => {
          const pct = max > 0 ? p.valueUsd / max : 0;
          return (
            <li key={p.iso3} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between text-sm">
                <span className="flex items-baseline gap-2">
                  <span className="w-4 text-xs font-medium text-slate-400">{idx + 1}</span>
                  <span className="font-medium text-slate-900">{p.name}</span>
                </span>
                <span className="text-slate-500">
                  <Money value={p.valueUsd} />
                  <span className="ml-2 text-slate-400">{formatPercent(p.share, 1)}</span>
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#00aeef]"
                  style={{ width: `${(pct * 100).toFixed(1)}%` }}
                  aria-hidden
                />
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

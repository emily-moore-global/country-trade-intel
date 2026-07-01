"use client";

import { useEffect, useState } from "react";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Money } from "@/components/Money";
import { fetchPartners, type PartnerResponse } from "@/lib/api/country";
import { formatPercent, partnerRoleLabel, type Flow } from "@/lib/utils/cn";

/**
 * Top trading partners for the selected country + flow.
 *   - exports -> top export destination countries
 *   - imports -> top import origin countries
 *
 * Fetched client-side from /api/country/[iso3]/partners so it loads independently of the
 * main sector view. Shares are of the country's total trade value for the flow (nothing
 * dropped — the "top N account for X%" line reconciles against the full total).
 */
type PartnerState =
  | { kind: "loading"; key: string }
  | { kind: "ready"; key: string; data: PartnerResponse }
  | { kind: "error"; key: string; message: string };

export function TradingPartners({ iso3, flow }: { iso3: string; flow: Flow }) {
  const key = `${iso3}:${flow}`;
  const [state, setState] = useState<PartnerState>({ kind: "loading", key });

  useEffect(() => {
    const controller = new AbortController();
    fetchPartners(iso3, flow, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ kind: "ready", key, data });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          kind: "error",
          key,
          message: err instanceof Error ? err.message : "Unknown error",
        });
      });
    return () => controller.abort();
  }, [iso3, flow, key]);

  // Show loading whenever the stored result is for a previous country/flow.
  const view: PartnerState = state.key === key ? state : { kind: "loading", key };
  const role = partnerRoleLabel(flow);
  const title = flow === "imports" ? "Top import origins" : "Top export destinations";

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardBody>
        {view.kind === "loading" && (
          <p className="py-6 text-center text-sm text-slate-500">Loading trading partners…</p>
        )}
        {view.kind === "error" && (
          <p className="py-6 text-center text-sm text-slate-500">
            Trading-partner data unavailable ({view.message}).
          </p>
        )}
        {view.kind === "ready" && <PartnerList data={view.data} role={role} />}
      </CardBody>
    </Card>
  );
}

function PartnerList({ data, role }: { data: PartnerResponse; role: string }) {
  const top = data.partners;
  if (top.length === 0) {
    return <p className="py-6 text-center text-sm text-slate-500">No partner data.</p>;
  }
  const topShare = top.reduce((s, p) => s + p.share, 0);
  const max = top.reduce((m, p) => Math.max(m, p.valueUsd), 0);

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">
        Top {top.length} {role} account for {formatPercent(topShare, 0)} of total{" "}
        {data.flow === "imports" ? "imports" : "exports"} (
        <Money value={data.totalUsd} /> across {data.partnerCount} partners).
      </p>
      <ol className="space-y-3">
        {top.map((p, idx) => {
          const pct = max > 0 ? p.valueUsd / max : 0;
          return (
            <li key={p.iso3} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between">
                <div className="flex items-baseline gap-3">
                  <span className="w-5 text-xs font-medium text-slate-400">{idx + 1}</span>
                  <span className="text-base font-semibold text-slate-900">{p.name}</span>
                </div>
                <div className="text-right text-sm">
                  <Money value={p.valueUsd} className="font-medium text-slate-900" />
                  <span className="ml-2 text-slate-500">{formatPercent(p.share, 1)}</span>
                </div>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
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

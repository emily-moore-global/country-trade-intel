"use client";

import { useEffect, useMemo, useState } from "react";
import { CountrySelector } from "@/components/CountrySelector";
import { CountryHeader } from "@/components/CountryHeader";
import { StatCards } from "@/components/StatCards";
import { SectorRanking } from "@/components/SectorRanking";
import { Products } from "@/components/Products";
import { NarrativeBox } from "@/components/NarrativeBox";
import { MethodologyDrawer } from "@/components/MethodologyDrawer";
import { AdvancedDetails } from "@/components/AdvancedDetails";
import { TradingPartners } from "@/components/TradingPartners";
import { FlowToggle } from "@/components/FlowToggle";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { fetchLiveCountry, fixtureFallback, liveToResult } from "@/lib/api/country";
import type { CountryTradeResult, LiveCountrySummary, TradeFlow } from "@/types/domain";

const DEFAULT_ISO3 = "deu";

type FetchStatus =
  | { kind: "loading"; key: string }
  | { kind: "ready"; key: string; data: LiveCountrySummary }
  | { kind: "error"; key: string; message: string };

const fetchKey = (iso3: string, flow: TradeFlow) => `${iso3}:${flow}`;

export default function Page() {
  const [iso3, setIso3] = useState(DEFAULT_ISO3);
  const [flow, setFlow] = useState<TradeFlow>("exports");
  const [methodologyOpen, setMethodologyOpen] = useState(false);
  const [status, setStatus] = useState<FetchStatus>({
    kind: "loading",
    key: fetchKey(DEFAULT_ISO3, "exports"),
  });

  const key = fetchKey(iso3, flow);

  useEffect(() => {
    const controller = new AbortController();
    fetchLiveCountry(iso3, flow, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setStatus({ kind: "ready", key, data });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const message = err instanceof Error ? err.message : "Unknown error";
        setStatus({ kind: "error", key, message });
      });
    return () => controller.abort();
  }, [iso3, flow, key]);

  // Treat the status as "loading" whenever iso3/flow changed but the new fetch hasn't landed.
  const effectiveStatus: FetchStatus = useMemo(
    () => (status.key === key ? status : { kind: "loading", key }),
    [status, key],
  );

  const result: CountryTradeResult | null = useMemo(() => {
    if (effectiveStatus.kind === "ready") return liveToResult(iso3, effectiveStatus.data);
    if (effectiveStatus.kind === "error") return fixtureFallback(iso3);
    return null;
  }, [effectiveStatus, iso3]);

  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3">
          <div className="flex items-center gap-2.5">
            {/* Brand mark placeholder — swap for the Moore logo asset (public/) when available. */}
            <span aria-hidden className="inline-block h-6 w-6 rounded-sm bg-primary" />
            <span className="text-base font-bold uppercase tracking-tight text-slate-900">
              Moore
            </span>
            <span aria-hidden className="mx-1 hidden h-5 w-px bg-slate-200 sm:block" />
            <div className="leading-tight">
              <h1 className="text-sm font-semibold tracking-tight text-slate-900">
                Market Sector Intelligence
              </h1>
              <p className="hidden text-[11px] text-slate-500 sm:block">
                Public 2024 trade data in Moore Global sector language
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <FlowToggle flow={flow} onChange={setFlow} />
            <span className="rounded-sm border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600">
              Data year: 2024
            </span>
            <Button variant="secondary" onClick={() => setMethodologyOpen(true)}>
              Methodology
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <aside className="lg:col-span-4 lg:sticky lg:top-6 lg:self-start">
            <CountrySelector selectedIso3={iso3} onSelect={setIso3} />
          </aside>

          <section className="space-y-6 lg:col-span-8">
            {effectiveStatus.kind === "loading" && !result && <LoadingPanel iso3={iso3} />}
            {effectiveStatus.kind === "error" && !result && (
              <ErrorPanel iso3={iso3} message={effectiveStatus.message} />
            )}
            {result && (
              <>
                <CountryHeader result={result} />
                <StatCards result={result} />
                <NarrativeBox result={result} />
                <SectorRanking result={result} />
                <Products result={result} iso3={iso3} flow={flow} />
                <TradingPartners iso3={iso3} flow={flow} />
                <AdvancedDetails result={result} />
              </>
            )}
          </section>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-6 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>
            Trade totals and sector breakdowns are live: data from the Observatory of Economic
            Complexity (2024 BACI), mapped through HS6 → NAICS6 → Moore Global sector. Hover any
            currency for the exact value.
          </span>
          <span className="shrink-0 text-slate-400">
            © {new Date().getFullYear()} Moore Global Network Limited. Internal use only.
          </span>
        </div>
      </footer>

      {result && (
        <MethodologyDrawer
          open={methodologyOpen}
          onClose={() => setMethodologyOpen(false)}
          result={result}
        />
      )}
    </div>
  );
}

function LoadingPanel({ iso3 }: { iso3: string }) {
  return (
    <Card>
      <CardBody className="space-y-2 py-12 text-center">
        <p className="text-base font-medium text-slate-900">
          Fetching 2024 trade data for {iso3.toUpperCase()}…
        </p>
        <p className="text-sm text-slate-500">
          First load takes a couple of seconds; cached lookups are instant.
        </p>
      </CardBody>
    </Card>
  );
}

function ErrorPanel({ iso3, message }: { iso3: string; message: string }) {
  return (
    <Card>
      <CardBody className="space-y-2 py-12 text-center">
        <p className="text-base font-medium text-slate-900">
          Could not load 2024 data for {iso3.toUpperCase()}
        </p>
        <p className="text-sm text-slate-500">{message}</p>
        <p className="pt-3 text-xs text-slate-500">
          Set <code>OEC_DISABLED=true</code> in <code>.env.local</code> to fall back to fixture-only mode for the three sample countries.
        </p>
      </CardBody>
    </Card>
  );
}

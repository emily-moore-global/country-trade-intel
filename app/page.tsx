"use client";

import { useEffect, useMemo, useState } from "react";
import { CountrySelector } from "@/components/CountrySelector";
import { CountryHeader } from "@/components/CountryHeader";
import { StatCards } from "@/components/StatCards";
import { SectorRanking } from "@/components/SectorRanking";
import { SubsectorDrilldown } from "@/components/SubsectorDrilldown";
import { NarrativeBox } from "@/components/NarrativeBox";
import { MethodologyDrawer } from "@/components/MethodologyDrawer";
import { AdvancedDetails } from "@/components/AdvancedDetails";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { getFixture } from "@/data/fixtures";
import { combineLiveAndFixture, fetchLiveCountry } from "@/lib/api/country";
import type { CountryTradeResult, LiveCountrySummary } from "@/types/domain";

const DEFAULT_ISO3 = "deu";

type FetchStatus =
  | { kind: "loading"; iso3: string }
  | { kind: "ready"; iso3: string; data: LiveCountrySummary }
  | { kind: "error"; iso3: string; message: string };

export default function Page() {
  const [iso3, setIso3] = useState(DEFAULT_ISO3);
  const [methodologyOpen, setMethodologyOpen] = useState(false);
  const [status, setStatus] = useState<FetchStatus>({ kind: "loading", iso3: DEFAULT_ISO3 });

  useEffect(() => {
    const controller = new AbortController();
    fetchLiveCountry(iso3, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setStatus({ kind: "ready", iso3, data });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const message = err instanceof Error ? err.message : "Unknown error";
        setStatus({ kind: "error", iso3, message });
      });
    return () => controller.abort();
  }, [iso3]);

  // Treat the status as "loading" whenever iso3 has changed but the new fetch hasn't completed yet.
  // This avoids a synchronous setState inside the effect body.
  const effectiveStatus: FetchStatus = useMemo(
    () => (status.iso3 === iso3 ? status : { kind: "loading", iso3 }),
    [status, iso3],
  );

  const fixture = useMemo(() => getFixture(iso3), [iso3]);

  const result: CountryTradeResult | null = useMemo(() => {
    if (effectiveStatus.kind === "ready") return combineLiveAndFixture(iso3, effectiveStatus.data);
    if (effectiveStatus.kind === "error" && fixture) return fixture; // graceful fallback to fixture-only
    return null;
  }, [effectiveStatus, iso3, fixture]);

  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-4">
          <div>
            <h1 className="text-base font-semibold tracking-tight text-slate-900">
              Country Trade Sector Intelligence
            </h1>
            <p className="text-xs text-slate-500">
              Moore Global · public trade data translated into Moore Global sectors
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600">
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
                {result.topSectors.length > 0 ? (
                  <>
                    <NarrativeBox result={result} />
                    <SectorRanking result={result} />
                    <SubsectorDrilldown result={result} />
                  </>
                ) : (
                  <PendingMappingPanel result={result} />
                )}
                <AdvancedDetails result={result} />
              </>
            )}
          </section>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-4 text-xs text-slate-500">
          Total exports are live from the Observatory of Economic Complexity (2024 BACI). Sector
          breakdown is illustrative until the Phase 3 HS→NAICS pipeline ships. Hover any currency for
          the exact value.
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

function PendingMappingPanel({ result }: { result: CountryTradeResult }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Sector breakdown</CardTitle>
      </CardHeader>
      <CardBody className="space-y-3">
        <p className="text-sm text-slate-700">
          {result.country.name}&apos;s 2024 export total ({result.topHs?.length ?? 0} top HS codes
          captured) is live from OEC. The Moore Global sector breakdown will be available once
          Phase 3 wires in the HS→NAICS concordance.
        </p>
        <p className="text-xs text-slate-500">
          You can preview the underlying HS codes via the Advanced details panel below.
        </p>
      </CardBody>
    </Card>
  );
}

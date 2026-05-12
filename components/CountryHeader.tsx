import type { CountryTradeResult, ResultSource } from "@/types/domain";
import { formatPercent } from "@/lib/utils/cn";
import { Money } from "@/components/Money";

export function CountryHeader({ result }: { result: CountryTradeResult }) {
  const badge = sourceBadge(result.provenance.source);
  const showCoverage = result.coverage.coverage > 0;
  return (
    <header className="flex flex-col gap-2 border-b border-slate-200 pb-6">
      <div className="flex flex-wrap items-baseline gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
          {result.country.name}
        </h1>
        <span className="rounded-full bg-[#00aeef]/10 px-3 py-1 text-xs font-medium uppercase tracking-wider text-[#0095cc]">
          Data year: {result.year}
        </span>
        {badge && (
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium uppercase tracking-wider ${badge.className}`}
            title={badge.title}
          >
            {badge.label}
          </span>
        )}
        {result.provenance.cached && (
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium uppercase tracking-wider text-slate-600" title="Served from local disk cache, not a fresh OEC fetch.">
            Cached
          </span>
        )}
      </div>
      <p className="text-sm text-slate-600">
        Total exports <Money value={result.totalExportsUsd} />
        {showCoverage && (
          <>
            {" "}· Mapping coverage {formatPercent(result.coverage.coverage, 0)}
          </>
        )}
      </p>
    </header>
  );
}

function sourceBadge(source: ResultSource):
  | { label: string; className: string; title: string }
  | null {
  switch (source) {
    case "fixture":
      return {
        label: "Sample data",
        className: "bg-amber-100 text-amber-800",
        title: "All numbers are illustrative Phase 1 fixture data.",
      };
    case "oec+fixture-sectors":
      return {
        label: "Live total · sample sectors",
        className: "bg-amber-100 text-amber-800",
        title: "Total exports are live from OEC; sector breakdown is still fixture-derived. Phase 3 replaces it with real mapping.",
      };
    case "oec-pending-mapping":
      return {
        label: "Live total · sectors pending",
        className: "bg-slate-200 text-slate-700",
        title: "Total exports are live from OEC. Sector breakdown awaits the Phase 3 HS→NAICS pipeline.",
      };
    case "oec":
      return null; // fully real — no badge needed
    default:
      return null;
  }
}

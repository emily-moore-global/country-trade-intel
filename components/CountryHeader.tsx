import type { CountryTradeResult, ResultSource } from "@/types/domain";
import { formatPercent, flowLabel } from "@/lib/utils/cn";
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
        <span className="rounded-sm bg-primary/10 px-3 py-1 text-xs font-medium uppercase tracking-wider text-primary-hover">
          Data year: {result.year}
        </span>
        <span
          className="rounded-sm bg-slate-100 px-3 py-1 text-xs font-medium uppercase tracking-wider text-slate-600"
          title="Merchandise (goods) trade only — services and domestic-only sectors are not included."
        >
          Goods trade
        </span>
        {badge && (
          <span
            className={`rounded-sm px-3 py-1 text-xs font-medium uppercase tracking-wider ${badge.className}`}
            title={badge.title}
          >
            {badge.label}
          </span>
        )}
        {result.provenance.cached && (
          <span className="rounded-sm bg-slate-100 px-3 py-1 text-xs font-medium uppercase tracking-wider text-slate-600" title="Served from local disk cache, not a fresh OEC fetch.">
            Cached
          </span>
        )}
      </div>
      <p className="text-sm text-slate-600">
        Total {flowLabel(result.flow).toLowerCase()} <Money value={result.totalExportsUsd} />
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
        label: "Fixture fallback",
        className: "bg-amber-100 text-amber-800",
        title: "OEC was unreachable — this is the Phase 1 illustrative fixture for this country, not live data.",
      };
    case "oec":
      return null; // live data is the normal case — no badge needed
    default:
      return null;
  }
}

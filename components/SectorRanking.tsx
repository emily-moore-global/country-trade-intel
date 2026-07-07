import type { CountryTradeResult } from "@/types/domain";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatPercent, flowNoun } from "@/lib/utils/cn";
import { Money } from "@/components/Money";

export function SectorRanking({ result }: { result: CountryTradeResult }) {
  const top = result.topSectors.slice(0, 5);
  const max = top.reduce((m, s) => Math.max(m, s.valueUsd), 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Top 5 goods-trade sectors by 2024 {flowNoun(result.flow) === "imports" ? "import" : "export"} value</CardTitle>
      </CardHeader>
      <CardBody>
        <ol className="space-y-3">
          {top.map((s, idx) => {
            const pct = max > 0 ? s.valueUsd / max : 0;
            return (
              <li key={s.sectorId} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between">
                  <div className="flex items-baseline gap-3">
                    <span className="w-5 text-xs font-medium text-slate-400">
                      {idx + 1}
                    </span>
                    <span className="text-base font-semibold text-slate-900">
                      {s.sectorName}
                    </span>
                  </div>
                  <div className="text-right text-sm">
                    <Money value={s.valueUsd} className="font-medium text-slate-900" />
                    <span className="ml-2 text-slate-500">
                      {formatPercent(s.share, 1)}
                    </span>
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-sm bg-slate-100">
                  <div
                    className="h-full rounded-sm bg-primary"
                    style={{ width: `${(pct * 100).toFixed(1)}%` }}
                    aria-hidden
                  />
                </div>
              </li>
            );
          })}
        </ol>
      </CardBody>
    </Card>
  );
}

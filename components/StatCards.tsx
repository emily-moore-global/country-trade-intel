import type { CountryTradeResult } from "@/types/domain";
import { Card, CardBody } from "@/components/ui/Card";
import { formatPercent, flowLabel } from "@/lib/utils/cn";
import { Money } from "@/components/Money";

export function StatCards({ result }: { result: CountryTradeResult }) {
  const items: { label: string; value: React.ReactNode; sub?: string }[] = [
    {
      label: `Total ${flowLabel(result.flow).toLowerCase()} (2024)`,
      value: <Money value={result.totalExportsUsd} />,
      sub: "Reported value",
    },
    {
      label: "Mapped to sectors",
      value: <Money value={result.coverage.mappedUsd} />,
      sub: `${formatPercent(result.coverage.coverage, 0)} of total`,
    },
    {
      label: "Top sector",
      value: result.topSectors[0]?.sectorName ?? "—",
      sub: result.topSectors[0]
        ? `${formatPercent(result.topSectors[0].share, 0)} of mapped`
        : undefined,
    },
    {
      label: "Unmapped",
      value: <Money value={result.unmappedUsd} />,
      sub: `${formatPercent(result.unmappedShare, 0)} of total`,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map((it) => (
        <Card key={it.label}>
          <CardBody className="space-y-1 px-5 py-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {it.label}
            </p>
            <p className="text-xl font-semibold text-slate-900">{it.value}</p>
            {it.sub && <p className="text-xs text-slate-500">{it.sub}</p>}
          </CardBody>
        </Card>
      ))}
    </div>
  );
}

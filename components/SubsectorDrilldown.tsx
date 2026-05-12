"use client";

import { useState } from "react";
import type { CountryTradeResult } from "@/types/domain";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { cn, formatPercent } from "@/lib/utils/cn";
import { Money } from "@/components/Money";

export function SubsectorDrilldown({ result }: { result: CountryTradeResult }) {
  const sectors = result.topSectors.slice(0, 5);
  const [expanded, setExpanded] = useState<number | null>(
    sectors[0]?.sectorId ?? null,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Subsector drilldown</CardTitle>
      </CardHeader>
      <CardBody className="space-y-2">
        {sectors.map((s) => {
          const isOpen = expanded === s.sectorId;
          return (
            <div key={s.sectorId} className="rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setExpanded(isOpen ? null : s.sectorId)}
                className={cn(
                  "flex w-full items-center justify-between px-4 py-3 text-left",
                  isOpen && "border-b border-slate-200 bg-slate-50/50",
                )}
                aria-expanded={isOpen}
              >
                <span className="font-medium text-slate-900">{s.sectorName}</span>
                <span className="text-sm text-slate-500">
                  <Money value={s.valueUsd} /> · {formatPercent(s.share, 0)}
                </span>
              </button>
              {isOpen && (
                <ul className="divide-y divide-slate-100">
                  {s.subsectors.map((sub) => (
                    <li
                      key={`${sub.subsectorId}-${sub.subsectorName}`}
                      className="flex items-center justify-between px-4 py-2.5 text-sm"
                    >
                      <span className="text-slate-700">{sub.subsectorName}</span>
                      <span className="text-slate-500">
                        <Money value={sub.valueUsd} />
                        <span className="ml-2 text-slate-400">
                          {formatPercent(sub.share, 0)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </CardBody>
    </Card>
  );
}

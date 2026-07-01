"use client";

import { useState } from "react";
import type { CountryTradeResult } from "@/types/domain";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Money } from "@/components/Money";
import { flowNoun } from "@/lib/utils/cn";

/**
 * Opt-in advanced view. Hidden by default per the spec — leadership users see
 * plain-English sector, product and partner labels first; analysts open this
 * section to audit the underlying HS codes. This is the only place HS codes
 * surface (design rule: no HS/NAICS codes in the default UI).
 */
export function AdvancedDetails({ result }: { result: CountryTradeResult }) {
  const [open, setOpen] = useState(false);
  const hasTopHs = result.topHs && result.topHs.length > 0;
  const hasSectors = result.topSectors.length > 0;
  const flowWord = flowNoun(result.flow);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Advanced details</CardTitle>
      </CardHeader>
      <CardBody>
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-600">
            Underlying HS6 codes behind the sector, product and partner views.
          </p>
          <Button variant="ghost" onClick={() => setOpen(!open)}>
            {open ? "Hide" : "Show"} details
          </Button>
        </div>
        {open && (
          <div className="mt-4 space-y-6 border-t border-slate-200 pt-4 text-sm">
            {hasTopHs && (
              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Top HS6 {flowWord === "imports" ? "import" : "export"} codes (live from OEC)
                </h4>
                <table className="w-full overflow-hidden rounded-lg border border-slate-200 text-left">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-2 w-24">HS6</th>
                      <th className="px-3 py-2">Description</th>
                      <th className="px-3 py-2 text-right w-32">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.topHs!.map((hs) => (
                      <tr key={hs.hsCode}>
                        <td className="px-3 py-2 font-mono text-slate-700">{hs.hsCode}</td>
                        <td className="px-3 py-2 text-slate-700">{hs.hsLabel ?? "—"}</td>
                        <td className="px-3 py-2 text-right text-slate-700">
                          <Money value={hs.valueUsd} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {hasSectors && (
              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Sectors and subsectors
                </h4>
                <p className="mb-2 text-xs text-slate-500">
                  Sectors are derived live from the HS6 codes above via the HS6→NAICS6→Moore Global
                  pipeline; each sector&rsquo;s subsectors are listed in ranked order.
                </p>
                <table className="w-full overflow-hidden rounded-lg border border-slate-200 text-left">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Sector</th>
                      <th className="px-3 py-2">Top subsectors</th>
                      <th className="px-3 py-2 text-right">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.topSectors.map((s) => (
                      <tr key={s.sectorId}>
                        <td className="px-3 py-2 font-medium text-slate-800">{s.sectorName}</td>
                        <td className="px-3 py-2 text-slate-600">
                          {s.subsectors.map((ss) => ss.subsectorName).join(", ")}
                        </td>
                        <td className="px-3 py-2 text-right text-slate-700">
                          <Money value={s.valueUsd} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {!hasTopHs && !hasSectors && (
              <p className="text-slate-500">
                No detail records available for this country yet.
              </p>
            )}
          </div>
        )}
      </CardBody>
    </Card>
  );
}

"use client";

import { Sheet } from "@/components/ui/Sheet";
import type { CountryTradeResult, ResultSource } from "@/types/domain";
import { formatPercent } from "@/lib/utils/cn";
import { Money } from "@/components/Money";

interface Props {
  open: boolean;
  onClose: () => void;
  result: CountryTradeResult;
}

export function MethodologyDrawer({ open, onClose, result }: Props) {
  const showCoverage = result.coverage.coverage > 0;
  return (
    <Sheet open={open} onClose={onClose} title="Methodology and provenance">
      <dl className="space-y-5 text-sm">
        <Row label="Source dataset">{sourceLabel(result.provenance.source, result.provenance.cube)}</Row>
        <Row label="Year">{result.year} (fixed for MVP)</Row>
        <Row label="Flow">Exports</Row>
        <Row label="HS level">{result.provenance.hsLevel}</Row>
        <Row label="Mapping path">
          HS{result.provenance.hsLevel === "HS6" ? "6" : "4"} → NAICS6 → Moore Global subsector → Moore Global sector
        </Row>
        <Row label="Many-to-many policy">
          When an HS code maps to multiple NAICS rows, value is split by weight (default: equal split if no weight is provided).
        </Row>
        {showCoverage ? (
          <>
            <Row label="Mapping coverage">
              {formatPercent(result.coverage.coverage, 1)} of reported export value mapped to a Moore Global sector.
            </Row>
            <Row label="Coverage breakdown">
              <ul className="mt-1 space-y-1 text-slate-600">
                <li>
                  Mapped: <Money value={result.coverage.mappedUsd} /> (
                  {formatPercent(result.coverage.coverage)})
                </li>
                <li>
                  No HS→NAICS link: <Money value={result.coverage.unmappedHsUsd} />
                </li>
                <li>
                  NAICS not in internal taxonomy: <Money value={result.coverage.unmappedNaicsUsd} />
                </li>
              </ul>
            </Row>
          </>
        ) : (
          <Row label="Mapping coverage">
            Pending — Phase 3 will produce the Moore Global sector breakdown from the live HS6 data.
          </Row>
        )}
        <Row label="Cache status">
          {result.provenance.cached
            ? "Served from local disk cache (.cache/oec/)"
            : "Fresh fetch from OEC"}
        </Row>
        <Row label="Taxonomy generated">{result.provenance.taxonomyGeneratedAt}</Row>
        <Row label="Result fetched">{result.provenance.fetchedAt}</Row>
        {result.provenance.notes && <Row label="Notes">{result.provenance.notes}</Row>}
      </dl>
    </Sheet>
  );
}

function sourceLabel(source: ResultSource, cube?: string): string {
  const cubeStr = cube ?? "trade_i_baci_a_22";
  switch (source) {
    case "fixture":
      return "Phase 1 illustrative fixture (not authoritative)";
    case "oec":
      return `OEC API · cube ${cubeStr}`;
    case "oec+fixture-sectors":
      return `OEC API · cube ${cubeStr} (total exports). Sector breakdown is still Phase 1 fixture (not authoritative).`;
    case "oec-pending-mapping":
      return `OEC API · cube ${cubeStr} (total exports). Sector breakdown pending Phase 3.`;
  }
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </dt>
      <dd className="mt-1 text-slate-800">{children}</dd>
    </div>
  );
}

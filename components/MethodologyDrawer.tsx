"use client";

import { Sheet } from "@/components/ui/Sheet";
import type { CountryTradeResult, ResultSource } from "@/types/domain";
import { formatPercent, flowLabel, flowNoun, partnerRoleLabel } from "@/lib/utils/cn";
import { Money } from "@/components/Money";

interface Props {
  open: boolean;
  onClose: () => void;
  result: CountryTradeResult;
}

export function MethodologyDrawer({ open, onClose, result }: Props) {
  const showCoverage = result.coverage.coverage > 0;
  const flowWord = flowNoun(result.flow);
  return (
    <Sheet open={open} onClose={onClose} title="Methodology and provenance">
      <dl className="space-y-5 text-sm">
        <Row label="Source dataset">{sourceLabel(result.provenance.source, result.provenance.cube)}</Row>
        <Row label="Year">{result.year} (fixed for MVP)</Row>
        <Row label="Flow">{flowLabel(result.flow)}</Row>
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
              {formatPercent(result.coverage.coverage, 1)} of reported {flowWord} value mapped to a Moore Global sector.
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
            No reported {flowWord} value could be mapped to a Moore Global sector for this country.
          </Row>
        )}
        <Row label="Product categories">
          The product browser uses the native HS hierarchy (Section → HS2 → HS4 → HS6) with labels
          supplied by OEC. The top categories are shown per level, with an &ldquo;Other&rdquo; rollup so every
          dollar of {flowWord} value stays visible. Product names are shown by default; the underlying
          HS codes are in Advanced details.
        </Row>
        <Row label="Trading partners">
          Top {partnerRoleLabel(result.flow)} come from a bilateral OEC cut (exporter × importer) and
          are a geographic view — they do <em>not</em> pass through the HS→NAICS→sector pipeline. Shares
          are of the country&rsquo;s total {flowWord} value. Per-product {partnerRoleLabel(result.flow)} (opened
          from a product) are the same cut restricted to a single HS6 code, fetched on demand.
        </Row>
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
      return "Phase 1 illustrative fixture (OEC unreachable — fallback only).";
    case "oec":
      return `OEC API · cube ${cubeStr}. Sectors derived via the HS6→NAICS6 (US Census, bridged to NAICS 2022) → Moore Global taxonomy pipeline.`;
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

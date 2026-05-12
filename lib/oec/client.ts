import { OecJsonRecordsResponse, type OecQueryParams, type OecTradeRecord } from "./types";
import { buildCountryExportsUrl, DEFAULT_CUBE, HS4_LEVEL, HS6_LEVEL, EXPORTER_LEVEL, IMPORTER_LEVEL } from "./queries";

/**
 * Pluggable trade data source. Any implementation that returns `OecTradeRecord[]`
 * can replace the default OEC client — for example an OECD adaptor or an OEC Pro client.
 * The mapping engine and aggregation layers are agnostic of the source.
 */
export interface TradeDataSource {
  fetchCountryTrade(params: Omit<OecQueryParams, "cube"> & { cube?: string }): Promise<OecTradeRecord[]>;
}

export class OecApiClient implements TradeDataSource {
  constructor(
    private readonly base?: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async fetchCountryTrade(
    params: Omit<OecQueryParams, "cube"> & { cube?: string },
  ): Promise<OecTradeRecord[]> {
    const cube = params.cube ?? DEFAULT_CUBE;
    const url = buildCountryExportsUrl({ ...params, cube }, this.base);

    const res = await this.fetchImpl(url, {
      headers: { accept: "application/json" },
      // Disable Next.js fetch caching at this layer — we cache to disk in lib/oec/cache.ts instead,
      // which gives us a typed cache and avoids the per-deployment Next data-cache quotas.
      cache: "no-store",
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new OecApiError(
        `OEC API responded ${res.status} ${res.statusText}: ${body.slice(0, 200)}`,
        res.status,
      );
    }
    const json = await res.json();
    const parsed = OecJsonRecordsResponse.parse(json);

    const hsIdField = `${params.hsLevel === "HS6" ? HS6_LEVEL : HS4_LEVEL} ID`;
    const hsLabelField = params.hsLevel === "HS6" ? HS6_LEVEL : HS4_LEVEL;
    const partyIdField = `${params.flow === "exports" ? EXPORTER_LEVEL : IMPORTER_LEVEL} ID`;

    return parsed.data.map((row) => ({
      year: Number(row["Year"] ?? 0),
      hsCode: String(row[hsIdField] ?? ""),
      hsLabel: typeof row[hsLabelField] === "string" ? (row[hsLabelField] as string) : undefined,
      exporterIso3:
        params.flow === "exports" ? String(row[partyIdField] ?? "").toLowerCase() : (params.exporterIso3 ?? ""),
      importerIso3:
        params.flow === "imports" ? String(row[partyIdField] ?? "").toLowerCase() : params.importerIso3,
      tradeValueUsd: Number(row["Trade Value"] ?? 0),
    }));
  }
}

export class OecApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "OecApiError";
  }
}

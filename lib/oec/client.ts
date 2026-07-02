import {
  OecJsonRecordsResponse,
  type OecQueryParams,
  type OecPartnerQueryParams,
  type OecTradeRecord,
  type OecPartnerRecord,
} from "./types";
import {
  buildCountryExportsUrl,
  buildCountryPartnersUrl,
  DEFAULT_CUBE,
  HS2_LEVEL,
  HS4_LEVEL,
  HS6_LEVEL,
  SECTION_LEVEL,
  EXPORTER_LEVEL,
  IMPORTER_LEVEL,
} from "./queries";

/**
 * Pluggable trade data source. Any implementation that returns the normalised record
 * shapes can replace the default OEC client — for example an OECD adaptor or an OEC Pro
 * client. The mapping engine and aggregation layers are agnostic of the source.
 */
export interface TradeDataSource {
  fetchCountryTrade(params: Omit<OecQueryParams, "cube"> & { cube?: string }): Promise<OecTradeRecord[]>;
  /** Bilateral cut: top trading partners for one country on the opposite side of the flow. */
  fetchCountryPartners(params: Omit<OecPartnerQueryParams, "cube"> & { cube?: string }): Promise<OecPartnerRecord[]>;
}

/**
 * Browser-like headers. OEC sits behind Cloudflare, which serves a 403 "Just a moment…"
 * bot challenge to requests that look automated (no User-Agent, datacenter IPs). A realistic
 * UA + Accept headers clears Cloudflare's basic bot rules; a full managed challenge would
 * still need a proxy / token / prebaked data (see HANDOVER for the OEC egress options).
 */
const OEC_REQUEST_HEADERS: Record<string, string> = {
  accept: "application/json",
  "accept-language": "en-US,en;q=0.9",
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
};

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
      headers: OEC_REQUEST_HEADERS,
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

    const str = (v: unknown) => (typeof v === "string" ? v : undefined);

    return parsed.data.map((row) => ({
      year: Number(row["Year"] ?? 0),
      hsCode: String(row[hsIdField] ?? ""),
      hsLabel: str(row[hsLabelField]),
      exporterIso3:
        params.flow === "exports" ? String(row[partyIdField] ?? "").toLowerCase() : (params.exporterIso3 ?? ""),
      importerIso3:
        params.flow === "imports" ? String(row[partyIdField] ?? "").toLowerCase() : params.importerIso3,
      tradeValueUsd: Number(row["Trade Value"] ?? 0),
      // Populated only when the query requested parents (includeParents).
      hs2Code: row[`${HS2_LEVEL} ID`] != null ? String(row[`${HS2_LEVEL} ID`]) : undefined,
      hs2Label: str(row[HS2_LEVEL]),
      hs4Code: row[`${HS4_LEVEL} ID`] != null ? String(row[`${HS4_LEVEL} ID`]) : undefined,
      hs4Label: str(row[HS4_LEVEL]),
      sectionLabel: str(row[SECTION_LEVEL]),
    }));
  }

  async fetchCountryPartners(
    params: Omit<OecPartnerQueryParams, "cube"> & { cube?: string },
  ): Promise<OecPartnerRecord[]> {
    const cube = params.cube ?? DEFAULT_CUBE;
    const url = buildCountryPartnersUrl({ ...params, cube }, this.base);

    const res = await this.fetchImpl(url, {
      headers: OEC_REQUEST_HEADERS,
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

    // Partners sit on the opposite side of the flow from the selected country.
    const partnerLevel = params.flow === "exports" ? IMPORTER_LEVEL : EXPORTER_LEVEL;
    const partnerIdField = `${partnerLevel} ID`;

    return parsed.data.map((row) => ({
      year: Number(row["Year"] ?? 0),
      partnerIso3: String(row[partnerIdField] ?? "").toLowerCase(),
      partnerName: typeof row[partnerLevel] === "string" ? (row[partnerLevel] as string) : undefined,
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

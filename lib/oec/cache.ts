/**
 * Disk-backed cache for OEC responses.
 *
 * 2024 data is static and the free OEC tier is rate-limited, so we persist each
 * (country, year, flow, hsLevel) tuple as a single JSON file under .cache/oec/
 * (gitignored). Cache hits return immediately; cache misses fetch from OEC,
 * write to disk, and return.
 *
 * To force a refresh, delete the .cache/oec/ directory or the specific file.
 */

import { promises as fs } from "node:fs";
import { resolve } from "node:path";
import type { OecTradeRecord } from "./types";

/**
 * Generic disk cache. Defaults to `OecTradeRecord[]` so existing callers are unchanged,
 * but is parameterised so the partner and product×partner cuts can reuse the same store.
 */
export interface OecCache<T = OecTradeRecord[]> {
  get(key: string): Promise<T | null>;
  set(key: string, value: T): Promise<void>;
}

export class NoopCache<T = OecTradeRecord[]> implements OecCache<T> {
  async get(): Promise<T | null> {
    return null;
  }
  async set(): Promise<void> {
    /* no-op */
  }
}

export class DiskCache<T = OecTradeRecord[]> implements OecCache<T> {
  constructor(private readonly dir: string) {}

  private filePath(key: string): string {
    // Keys are constrained by cacheKey() so this is safe; defence-in-depth strip:
    const safe = key.replace(/[^a-z0-9_]/gi, "_");
    return resolve(this.dir, `${safe}.json`);
  }

  async get(key: string): Promise<T | null> {
    try {
      const buf = await fs.readFile(this.filePath(key), "utf-8");
      return JSON.parse(buf) as T;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw e;
    }
  }

  async set(key: string, value: T): Promise<void> {
    // Best-effort: on a read-only or ephemeral filesystem (e.g. serverless/Vercel, where only
    // /tmp is writable) a failed write must degrade to "no cache" rather than failing the whole
    // request. Point OEC_CACHE_DIR at a writable path (e.g. /tmp/oec-cache) to enable caching there.
    try {
      await fs.mkdir(this.dir, { recursive: true });
      await fs.writeFile(this.filePath(key), JSON.stringify(value), "utf-8");
    } catch {
      /* cache disabled for this write; read path will simply re-fetch next time */
    }
  }
}

/**
 * Build a disk cache key. `hsLevel` and `view` are optional discriminators appended when
 * present, so existing keys (e.g. `deu_2024_exports_HS6`) are unchanged while partner and
 * per-product cuts get distinct files (e.g. `irl_2024_exports_partners`).
 */
export function cacheKey(parts: {
  country: string;
  year: number;
  flow: string;
  hsLevel?: string;
  view?: string;
}) {
  return [parts.country, parts.year, parts.flow, parts.hsLevel, parts.view]
    .filter((s) => s !== undefined && s !== "")
    .join("_");
}

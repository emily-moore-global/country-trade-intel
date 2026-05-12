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

export interface OecCache {
  get(key: string): Promise<OecTradeRecord[] | null>;
  set(key: string, value: OecTradeRecord[]): Promise<void>;
}

export class NoopCache implements OecCache {
  async get(): Promise<OecTradeRecord[] | null> {
    return null;
  }
  async set(): Promise<void> {
    /* no-op */
  }
}

export class DiskCache implements OecCache {
  constructor(private readonly dir: string) {}

  private filePath(key: string): string {
    // Keys are constrained by cacheKey() so this is safe; defence-in-depth strip:
    const safe = key.replace(/[^a-z0-9_]/gi, "_");
    return resolve(this.dir, `${safe}.json`);
  }

  async get(key: string): Promise<OecTradeRecord[] | null> {
    try {
      const buf = await fs.readFile(this.filePath(key), "utf-8");
      return JSON.parse(buf) as OecTradeRecord[];
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw e;
    }
  }

  async set(key: string, value: OecTradeRecord[]): Promise<void> {
    await fs.mkdir(this.dir, { recursive: true });
    await fs.writeFile(this.filePath(key), JSON.stringify(value), "utf-8");
  }
}

export function cacheKey(parts: { country: string; year: number; flow: string; hsLevel: string }) {
  return `${parts.country}_${parts.year}_${parts.flow}_${parts.hsLevel}`;
}

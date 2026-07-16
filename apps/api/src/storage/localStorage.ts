import path from "node:path";
import fs from "node:fs/promises";
import { env } from "../config/env.js";
import type { Storage } from "./types.js";

/**
 * Serves files that already live under OUTPUT_DIR via the existing
 * `/api/files/:runId/...` route (see routes/generate.ts) — this class exists
 * mainly so callers can use the same Storage interface regardless of driver;
 * `put` is a no-op copy for files not already in place.
 */
export class LocalStorage implements Storage {
  constructor(private apiBaseUrl: string) {}

  async put(key: string, data: Buffer): Promise<string> {
    const filePath = path.join(env.outputDir, key);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, data);
    return this.getUrl(key);
  }

  getUrl(key: string): string {
    return `${this.apiBaseUrl}/api/files/${key}`;
  }
}

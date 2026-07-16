import path from "node:path";
import fs from "node:fs/promises";
import { env, hasS3 } from "../config/env.js";
import { LocalStorage } from "./localStorage.js";
import { S3Storage } from "./s3Storage.js";
import type { Storage } from "./types.js";

const API_BASE_URL = `http://localhost:${env.port}`;

let _storage: Storage | undefined;
export function storage(): Storage {
  if (!_storage) _storage = hasS3() ? new S3Storage() : new LocalStorage(API_BASE_URL);
  return _storage;
}

function contentTypeFor(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  return "application/octet-stream";
}

/**
 * After a pipeline run finishes writing to local disk (env.outputDir/runId/...),
 * mirrors every file to S3-compatible storage when configured. No-op when
 * STORAGE_DRIVER=local (the default) — files stay served from disk via the
 * existing /api/files/:runId/... route, unchanged from phase 1.
 */
export async function syncRunToStorage(runId: string): Promise<Record<string, string>> {
  const urls: Record<string, string> = {};
  if (!hasS3()) return urls;

  const runDir = path.join(env.outputDir, runId);
  const files = await walk(runDir);
  const s3 = storage();
  for (const filePath of files) {
    const relKey = path.relative(env.outputDir, filePath).split(path.sep).join("/");
    const data = await fs.readFile(filePath);
    const url = await s3.put(relKey, data, contentTypeFor(filePath));
    urls[relKey] = url;
  }
  return urls;
}

async function walk(dir: string): Promise<string[]> {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else files.push(full);
  }
  return files;
}

export type { Storage };

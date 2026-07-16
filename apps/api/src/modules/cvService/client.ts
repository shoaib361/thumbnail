import fs from "node:fs/promises";
import { env, hasCVService } from "../../config/env.js";

export interface Detection {
  label: string;
  confidence: number;
  bbox: { x: number; y: number; width: number; height: number };
}

export interface DetectObjectsResult {
  width: number;
  height: number;
  detections: Detection[];
}

export interface OCRRegion {
  text: string;
  confidence: number;
  bbox: { x: number; y: number; width: number; height: number };
}

async function postImage(pathname: string, filePath: string): Promise<Response> {
  const data = await fs.readFile(filePath);
  const form = new FormData();
  form.append("file", new Blob([data]), "image.png");
  return fetch(`${env.cvServiceUrl}${pathname}`, { method: "POST", body: form });
}

/**
 * Every function here MUST be called behind `hasCVService()` — callers get an
 * explicit error otherwise, matching the hasLLM()/hasDB() guard pattern used
 * throughout the rest of the API so it's always obvious a call site forgot
 * the feature-flag check rather than silently no-op-ing.
 */
function assertConfigured() {
  if (!hasCVService()) {
    throw new Error("CV service functions called without CV_SERVICE_URL configured. Callers must check hasCVService() first.");
  }
}

export async function detectObjects(filePath: string): Promise<DetectObjectsResult> {
  assertConfigured();
  const res = await postImage("/detect-objects", filePath);
  if (!res.ok) throw new Error(`CV service /detect-objects failed: ${res.status}`);
  return res.json() as Promise<DetectObjectsResult>;
}

export async function enhanceFace(filePath: string): Promise<Buffer> {
  assertConfigured();
  const res = await postImage("/enhance-face", filePath);
  if (!res.ok) throw new Error(`CV service /enhance-face failed: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

export async function removeBackground(filePath: string): Promise<Buffer> {
  assertConfigured();
  const res = await postImage("/remove-background", filePath);
  if (!res.ok) throw new Error(`CV service /remove-background failed: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

export async function blurBackground(filePath: string): Promise<Buffer> {
  assertConfigured();
  const res = await postImage("/blur-background", filePath);
  if (!res.ok) throw new Error(`CV service /blur-background failed: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

export async function readText(filePath: string): Promise<{ regions: OCRRegion[] }> {
  assertConfigured();
  const res = await postImage("/read-text", filePath);
  if (!res.ok) throw new Error(`CV service /read-text failed: ${res.status}`);
  return res.json() as Promise<{ regions: OCRRegion[] }>;
}

import fs from "node:fs/promises";
import type { GeneratedThumbnail } from "@thumbnail-ai/shared";
import { hasCVService } from "../../config/env.js";
import { blurBackground } from "../cvService/client.js";

/**
 * Background Engine: keeps the detected subject sharp while softly blurring
 * everything behind it, removing visual distractions per the spec. Real
 * matting via the Python CV service (rembg) when configured; no-op otherwise.
 */
export async function applyBackgroundEngine(thumbnails: GeneratedThumbnail[]): Promise<{ notes: string[] }> {
  if (!hasCVService()) return { notes: ["Background engine skipped: CV_SERVICE_URL not configured."] };

  const notes: string[] = [];
  for (const thumbnail of thumbnails) {
    try {
      const processed = await blurBackground(thumbnail.filePath);
      await fs.writeFile(thumbnail.filePath, processed);
    } catch (err) {
      notes.push(`Background engine skipped for thumbnail ${thumbnail.id}: ${(err as Error).message}`);
    }
  }
  return { notes };
}

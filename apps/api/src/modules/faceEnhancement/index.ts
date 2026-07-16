import fs from "node:fs/promises";
import type { GeneratedThumbnail } from "@thumbnail-ai/shared";
import { hasCVService } from "../../config/env.js";
import { enhanceFace } from "../cvService/client.js";

/**
 * Face Enhancement: upscale/sharpen/denoise/lighting pass (+ eye/skin
 * smoothing when a face is detected) via the Python CV service. No-op when
 * CV_SERVICE_URL isn't configured — thumbnails pass through unmodified,
 * same as before this module existed.
 */
export async function enhanceThumbnails(thumbnails: GeneratedThumbnail[]): Promise<{ notes: string[] }> {
  if (!hasCVService()) return { notes: ["Face enhancement skipped: CV_SERVICE_URL not configured."] };

  const notes: string[] = [];
  for (const thumbnail of thumbnails) {
    try {
      const enhanced = await enhanceFace(thumbnail.filePath);
      await fs.writeFile(thumbnail.filePath, enhanced);
    } catch (err) {
      notes.push(`Face enhancement skipped for thumbnail ${thumbnail.id}: ${(err as Error).message}`);
    }
  }
  return { notes };
}

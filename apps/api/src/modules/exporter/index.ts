import path from "node:path";
import fs from "node:fs/promises";
import sharp from "sharp";
import type { ExportedFiles, GeneratedThumbnail } from "@thumbnail-ai/shared";

/**
 * Lightweight, real "enhancement" pass applied to the winning thumbnail
 * before export: mild upscale, sharpening, and auto contrast/levels
 * normalization via sharp. This covers the generic part of the spec's Face
 * Enhancement module (upscale/sharpen/lighting) using real image processing;
 * the face-specific parts (eye/skin retouching) need a dedicated model and
 * are deferred to a future CV service, noted in the README roadmap.
 */
async function enhance(inputPath: string): Promise<Buffer> {
  const image = sharp(inputPath);
  const metadata = await image.metadata();
  const targetWidth = Math.round((metadata.width ?? 1280) * 1.25);

  return image
    .resize({ width: targetWidth, kernel: sharp.kernel.lanczos3 })
    .normalise()
    .sharpen({ sigma: 1.1 })
    .modulate({ saturation: 1.08 })
    .png()
    .toBuffer();
}

/**
 * Export: enhances the selected best thumbnail, then writes PNG/JPG/WebP
 * copies into the run's `exported/` directory.
 */
export async function exportBest(thumbnail: GeneratedThumbnail, runDir: string): Promise<ExportedFiles> {
  const exportDir = path.join(runDir, "exported");
  await fs.mkdir(exportDir, { recursive: true });

  const enhanced = await enhance(thumbnail.filePath);

  const pngPath = path.join(exportDir, "best.png");
  const jpgPath = path.join(exportDir, "best.jpg");
  const webpPath = path.join(exportDir, "best.webp");

  await fs.writeFile(pngPath, enhanced);
  await sharp(enhanced).jpeg({ quality: 92 }).toFile(jpgPath);
  await sharp(enhanced).webp({ quality: 92 }).toFile(webpPath);

  return { png: pngPath, jpg: jpgPath, webp: webpPath };
}

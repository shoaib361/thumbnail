import { randomUUID } from "node:crypto";
import path from "node:path";
import fs from "node:fs/promises";
import type { ConceptBrief, GeneratedThumbnail } from "@thumbnail-ai/shared";
import { env } from "../../config/env.js";
import type { ImageProvider } from "./types.js";
import { MockImageProvider } from "./providers/mock.js";
import { ReplicateFluxProvider } from "./providers/replicateFlux.js";
import { StabilitySDXLProvider } from "./providers/stabilitySDXL.js";
import { ComfyUIProvider } from "./providers/comfyUI.js";

const THUMBNAIL_WIDTH = 1280;
const THUMBNAIL_HEIGHT = 720;

function resolveProvider(): ImageProvider {
  switch (env.imageProvider) {
    case "replicate-flux":
      return new ReplicateFluxProvider();
    case "stability-sdxl":
      return new StabilitySDXLProvider();
    case "comfyui":
      return new ComfyUIProvider();
    case "mock":
    default:
      return new MockImageProvider();
  }
}

/**
 * Image Generator: turns each optimized ConceptBrief into a rendered
 * thumbnail image via the configured provider, saving each to OUTPUT_DIR.
 */
export async function generateThumbnails(
  concepts: ConceptBrief[],
  runDir: string,
): Promise<GeneratedThumbnail[]> {
  const provider = resolveProvider();
  await fs.mkdir(runDir, { recursive: true });

  const results: GeneratedThumbnail[] = [];
  for (const concept of concepts) {
    const buffer = await provider.generate({
      concept,
      width: THUMBNAIL_WIDTH,
      height: THUMBNAIL_HEIGHT,
    });
    const id = randomUUID();
    const filePath = path.join(runDir, `${id}.png`);
    await fs.writeFile(filePath, buffer);
    results.push({
      id,
      conceptId: concept.id,
      filePath,
      width: THUMBNAIL_WIDTH,
      height: THUMBNAIL_HEIGHT,
      providerUsed: provider.name,
      prompt: concept.optimizedPrompt,
    });
  }
  return results;
}

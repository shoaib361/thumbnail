import { env } from "../../../config/env.js";
import type { ImageGenerationRequest, ImageProvider } from "../types.js";

/**
 * Real Flux adapter via Replicate's HTTP API. Inactive until
 * REPLICATE_API_TOKEN is set; wiring it in requires zero changes anywhere
 * else in the pipeline because everything downstream only depends on the
 * ImageProvider interface.
 *
 * Not yet exercised against the live API in this environment (no credentials
 * configured) — validate the model version slug/response shape against
 * https://replicate.com/black-forest-labs/flux-schnell before first real use.
 */
export class ReplicateFluxProvider implements ImageProvider {
  name = "replicate-flux";

  async generate(req: ImageGenerationRequest): Promise<Buffer> {
    if (!env.replicateApiToken) {
      throw new Error(
        "IMAGE_PROVIDER=replicate-flux requires REPLICATE_API_TOKEN to be set in .env",
      );
    }

    const createRes = await fetch("https://api.replicate.com/v1/models/black-forest-labs/flux-schnell/predictions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.replicateApiToken}`,
        "Content-Type": "application/json",
        Prefer: "wait",
      },
      body: JSON.stringify({
        input: {
          prompt: req.concept.optimizedPrompt,
          aspect_ratio: "16:9",
          output_format: "png",
        },
      }),
    });

    if (!createRes.ok) {
      throw new Error(`Replicate request failed: ${createRes.status} ${await createRes.text()}`);
    }

    const prediction = (await createRes.json()) as { output?: string[] | string };
    const outputUrl = Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;
    if (!outputUrl) {
      throw new Error("Replicate prediction returned no output image URL");
    }

    const imageRes = await fetch(outputUrl);
    if (!imageRes.ok) {
      throw new Error(`Failed to download generated image: ${imageRes.status}`);
    }
    return Buffer.from(await imageRes.arrayBuffer());
  }
}

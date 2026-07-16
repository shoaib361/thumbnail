import { env } from "../../../config/env.js";
import type { ImageGenerationRequest, ImageProvider } from "../types.js";

/**
 * Real SDXL adapter via Stability AI's REST API. Inactive until
 * STABILITY_API_KEY is set. Same swap-in contract as ReplicateFluxProvider.
 *
 * Not yet exercised against the live API in this environment (no credentials
 * configured) — validate the endpoint/response shape against
 * https://platform.stability.ai/docs/api-reference before first real use.
 */
export class StabilitySDXLProvider implements ImageProvider {
  name = "stability-sdxl";

  async generate(req: ImageGenerationRequest): Promise<Buffer> {
    if (!env.stabilityApiKey) {
      throw new Error(
        "IMAGE_PROVIDER=stability-sdxl requires STABILITY_API_KEY to be set in .env",
      );
    }

    const form = new FormData();
    form.append("prompt", req.concept.optimizedPrompt);
    form.append("aspect_ratio", "16:9");
    form.append("output_format", "png");
    form.append("model", "sd3.5-large");

    const res = await fetch("https://api.stability.ai/v2beta/stable-image/generate/sd3", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.stabilityApiKey}`,
        Accept: "image/*",
      },
      body: form,
    });

    if (!res.ok) {
      throw new Error(`Stability request failed: ${res.status} ${await res.text()}`);
    }
    return Buffer.from(await res.arrayBuffer());
  }
}

import { randomUUID, randomInt } from "node:crypto";
import { env } from "../../../config/env.js";
import type { ImageGenerationRequest, ImageProvider } from "../types.js";

interface ComfyHistoryEntry {
  outputs?: Record<string, { images?: { filename: string; subfolder: string; type: string }[] }>;
  status?: { status_str?: string; completed?: boolean };
}

/**
 * Real Flux adapter that talks to a locally- or remotely-running ComfyUI
 * server's HTTP API (default http://127.0.0.1:8188) instead of a hosted
 * inference API — no per-image cost, runs on your own hardware.
 *
 * Uses the single-file "fp8 checkpoint" loading path (CheckpointLoaderSimple),
 * matching Comfy-Org/flux1-schnell's flux1-schnell-fp8.safetensors — the
 * smallest official Flux Schnell distribution (~17GB, one file in
 * ComfyUI/models/checkpoints/), which is the practical choice on machines
 * without a lot of VRAM/RAM. Configure COMFYUI_CHECKPOINT_NAME if you're
 * using a different checkpoint filename.
 *
 * Submits the workflow via POST /prompt, polls GET /history/:id until the
 * SaveImage node has output, then downloads the PNG via GET /view. If
 * ComfyUI rejects the graph (e.g. "checkpoint not found"), its validation
 * error is surfaced directly so the checkpoint filename can be fixed.
 */
export class ComfyUIProvider implements ImageProvider {
  name = "comfyui";

  private baseUrl = env.comfyuiUrl.replace(/\/$/, "");

  async generate(req: ImageGenerationRequest): Promise<Buffer> {
    if (!this.baseUrl) {
      throw new Error("IMAGE_PROVIDER=comfyui requires COMFYUI_URL to be set in .env (e.g. http://127.0.0.1:8188)");
    }

    const clientId = randomUUID();
    const workflow = this.buildWorkflow(req);

    const submitRes = await fetch(`${this.baseUrl}/prompt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: workflow, client_id: clientId }),
    });

    if (!submitRes.ok) {
      const body = await submitRes.text();
      throw new Error(
        `ComfyUI rejected the workflow (${submitRes.status}): ${body}. ` +
          `This usually means the checkpoint filename doesn't match what's installed — check COMFYUI_CHECKPOINT_NAME against ComfyUI/models/checkpoints/.`,
      );
    }

    const { prompt_id: promptId } = (await submitRes.json()) as { prompt_id: string };
    const entry = await this.pollHistory(promptId);

    const images = Object.values(entry.outputs ?? {}).flatMap((o) => o.images ?? []);
    const image = images[0];
    if (!image) {
      throw new Error(`ComfyUI job ${promptId} finished with no output image (SaveImage node produced nothing).`);
    }

    const params = new URLSearchParams({ filename: image.filename, subfolder: image.subfolder, type: image.type });
    const imageRes = await fetch(`${this.baseUrl}/view?${params}`);
    if (!imageRes.ok) {
      throw new Error(`Failed to download image from ComfyUI: ${imageRes.status}`);
    }
    return Buffer.from(await imageRes.arrayBuffer());
  }

  /**
   * On CPU-only / low-RAM machines a single image can realistically take many
   * minutes (the model is paged from disk on every step), so this polls for
   * a long time by design — see COMFYUI_TIMEOUT_MS if you need it even longer.
   */
  private async pollHistory(promptId: string, timeoutMs = env.comfyuiTimeoutMs, intervalMs = 2000): Promise<ComfyHistoryEntry> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const res = await fetch(`${this.baseUrl}/history/${promptId}`);
      if (res.ok) {
        const history = (await res.json()) as Record<string, ComfyHistoryEntry>;
        const entry = history[promptId];
        if (entry?.outputs && Object.keys(entry.outputs).length > 0) return entry;
      }
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }
    throw new Error(
      `Timed out waiting ${Math.round(timeoutMs / 1000)}s for ComfyUI job ${promptId} to finish. ` +
        `On low-RAM/CPU-only machines this can genuinely take longer than the default — raise COMFYUI_TIMEOUT_MS.`,
    );
  }

  /** Single-checkpoint Flux graph (CheckpointLoaderSimple) — see class docstring. */
  private buildWorkflow(req: ImageGenerationRequest): Record<string, unknown> {
    const seed = randomInt(0, Number.MAX_SAFE_INTEGER);

    return {
      "4": {
        class_type: "CheckpointLoaderSimple",
        inputs: { ckpt_name: env.comfyuiCheckpointName },
      },
      "6": {
        class_type: "CLIPTextEncode",
        inputs: { text: req.concept.optimizedPrompt, clip: ["4", 1] },
      },
      "8": {
        class_type: "VAEDecode",
        inputs: { samples: ["13", 0], vae: ["4", 2] },
      },
      "9": {
        class_type: "SaveImage",
        inputs: { filename_prefix: "thumbnail-ai", images: ["8", 0] },
      },
      "13": {
        class_type: "SamplerCustomAdvanced",
        inputs: {
          noise: ["25", 0],
          guider: ["22", 0],
          sampler: ["16", 0],
          sigmas: ["17", 0],
          latent_image: ["27", 0],
        },
      },
      "16": {
        class_type: "KSamplerSelect",
        inputs: { sampler_name: env.comfyuiSampler },
      },
      "17": {
        class_type: "BasicScheduler",
        inputs: { scheduler: env.comfyuiScheduler, steps: env.comfyuiSteps, denoise: 1, model: ["4", 0] },
      },
      "22": {
        class_type: "BasicGuider",
        inputs: { model: ["4", 0], conditioning: ["26", 0] },
      },
      "25": {
        class_type: "RandomNoise",
        inputs: { noise_seed: seed },
      },
      "26": {
        class_type: "FluxGuidance",
        inputs: { conditioning: ["6", 0], guidance: env.comfyuiGuidance },
      },
      "27": {
        class_type: "EmptySD3LatentImage",
        inputs: { width: req.width, height: req.height, batch_size: 1 },
      },
    };
  }
}

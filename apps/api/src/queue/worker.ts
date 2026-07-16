import { Worker } from "bullmq";
import type { PipelineProgressEvent, PipelineResult } from "@thumbnail-ai/shared";
import { GENERATION_QUEUE_NAME, redisConnection, type GenerationJobData } from "./queue.js";
import { runPipeline } from "../agent/run.js";
import { logger } from "../middleware/logger.js";
import { hasDB } from "../config/env.js";
import { syncRunToStorage } from "../storage/index.js";
import { markGenerationFailed, markGenerationRunning, persistGenerationResult } from "../db/repositories/projectRepository.js";

const worker = new Worker<GenerationJobData, PipelineResult>(
  GENERATION_QUEUE_NAME,
  async (job) => {
    if (hasDB()) await markGenerationRunning(job.id!).catch(() => undefined);

    const onProgress = (event: PipelineProgressEvent) => {
      job.updateProgress(event as unknown as Record<string, unknown>).catch(() => undefined);
    };

    const result = await runPipeline(job.data.input, { onProgress });
    await syncRunToStorage(result.runId).catch((err) => logger.error({ err }, "storage sync failed"));

    if (hasDB() && job.data.projectId) {
      await persistGenerationResult(job.data.projectId, job.id!, result).catch((err) =>
        logger.error({ err }, "failed to persist generation result"),
      );
    }
    return result;
  },
  { connection: redisConnection(), concurrency: 4 },
);

worker.on("failed", async (job, err) => {
  logger.error({ jobId: job?.id, err }, "generation job failed");
  if (job && hasDB()) await markGenerationFailed(job.id!, err.message).catch(() => undefined);
});
worker.on("completed", (job) => logger.info({ jobId: job.id }, "generation job completed"));

logger.info("Generation worker started, waiting for jobs...");

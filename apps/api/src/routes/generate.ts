import { randomUUID } from "node:crypto";
import path from "node:path";
import fs from "node:fs";
import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import type { PipelineInput, PipelineProgressEvent, PipelineResult } from "@thumbnail-ai/shared";
import { NICHES, STYLES } from "@thumbnail-ai/shared";
import { env, hasDB, hasQueue } from "../config/env.js";
import { runPipeline } from "../agent/run.js";
import { optionalAuth } from "../modules/auth/middleware.js";
import { generationQueue, generationQueueEvents } from "../queue/queue.js";
import type { GenerationJobData } from "../queue/queue.js";
import { debitForGeneration } from "../db/repositories/creditRepository.js";
import { createGenerationRun, createProject } from "../db/repositories/projectRepository.js";
import { getBrandKitForUser } from "../db/repositories/brandKitRepository.js";
import { logUsage } from "../db/repositories/usageLogRepository.js";
import { syncRunToStorage } from "../storage/index.js";

const router = Router();

fs.mkdirSync(env.uploadsDir, { recursive: true });
const upload = multer({ dest: env.uploadsDir, limits: { fileSize: 15 * 1024 * 1024 } });

// --- In-memory job state, used only when Redis/BullMQ is not configured
// (STORAGE_DRIVER=local, zero-config dev path). When a queue is configured,
// job state instead lives in Redis/BullMQ and progress is bridged via
// generationQueueEvents() below.
interface InMemoryJob {
  events: PipelineProgressEvent[];
  subscribers: Set<(event: PipelineProgressEvent) => void>;
  result?: PipelineResult;
  error?: string;
  done: boolean;
}
const inMemoryJobs = new Map<string, InMemoryJob>();

const InputSchema = z.object({
  title: z.string().min(3).max(200),
  description: z.string().max(2000).optional(),
  niche: z.enum(NICHES).optional(),
  style: z.enum(STYLES),
  conceptCount: z.coerce.number().min(4).max(8).optional(),
  brandColors: z.string().optional(), // comma-separated hex list from a form field
  brandKitId: z.string().optional(),
});

async function buildPipelineInput(
  parsed: z.infer<typeof InputSchema>,
  faceFile: Express.Multer.File | undefined,
  logoFile: Express.Multer.File | undefined,
  userId: string | undefined,
): Promise<PipelineInput> {
  const brandColors = parsed.brandColors
    ? parsed.brandColors.split(",").map((c: string) => c.trim()).filter(Boolean)
    : undefined;

  const input: PipelineInput = {
    title: parsed.title,
    description: parsed.description,
    niche: parsed.niche,
    style: parsed.style,
    conceptCount: parsed.conceptCount,
    assets: {
      faceImagePath: faceFile?.path,
      logoImagePath: logoFile?.path,
      brandColors,
    },
  };

  if (parsed.brandKitId && userId && hasDB()) {
    const kit = await getBrandKitForUser(parsed.brandKitId, userId);
    if (kit) {
      input.assets = input.assets ?? {};
      if (!input.assets.brandColors?.length && kit.brandColors.length) {
        input.assets.brandColors = kit.brandColors;
      }
    }
  }

  return input;
}

/** Enqueues (or runs in-process) one generation and returns the jobId to poll/subscribe to. */
async function startGenerationJob(
  input: PipelineInput,
  meta: { userId?: string; projectId?: string; regenerationScope?: string; parentRunId?: string },
): Promise<string> {
  if (hasQueue()) {
    const jobId = randomUUID();
    await generationQueue().add("generate", { input, ...meta } satisfies GenerationJobData, { jobId });
    if (hasDB() && meta.projectId) await createGenerationRun(meta.projectId, jobId);
    return jobId;
  }

  const jobId = randomUUID();
  const job: InMemoryJob = { events: [], subscribers: new Set(), done: false };
  inMemoryJobs.set(jobId, job);

  const onProgress = (event: PipelineProgressEvent) => {
    job.events.push(event);
    for (const sub of job.subscribers) sub(event);
  };

  if (hasDB() && meta.projectId) await createGenerationRun(meta.projectId, jobId);

  runPipeline(input, { onProgress })
    .then(async (result) => {
      await syncRunToStorage(result.runId).catch(() => undefined);
      job.result = result;
      job.done = true;
      onProgress({ stage: "done", message: "Complete", progress: 1, data: result });
    })
    .catch((err: unknown) => {
      job.error = err instanceof Error ? err.message : String(err);
      job.done = true;
      onProgress({ stage: "error", message: job.error, progress: 1 });
    });

  return jobId;
}

router.post(
  "/generate",
  optionalAuth,
  upload.fields([{ name: "face", maxCount: 1 }, { name: "logo", maxCount: 1 }]),
  async (req, res, next) => {
    try {
      const parsed = InputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() });
      }

      const files = req.files as { [field: string]: Express.Multer.File[] } | undefined;
      const faceFile = files?.face?.[0];
      const logoFile = files?.logo?.[0];
      const userId = req.auth?.userId;

      const input = await buildPipelineInput(parsed.data, faceFile, logoFile, userId);

      let projectId: string | undefined;
      if (userId && hasDB()) {
        await debitForGeneration(userId, env.generationCreditCost, "generation", input.title);
        const project = await createProject(userId, input.title, input, parsed.data.brandKitId);
        projectId = project.id;
        await logUsage(userId, "generation", { niche: input.niche, style: input.style });
      }

      const jobId = await startGenerationJob(input, { userId, projectId });
      res.status(202).json({ jobId, projectId });
    } catch (err) {
      next(err);
    }
  },
);

const BatchSchema = InputSchema.extend({ count: z.coerce.number().min(1).max(24).default(4) });

/** Batch Generator: fans out `count` independent generation jobs for the same brief. */
router.post(
  "/generate/batch",
  optionalAuth,
  upload.fields([{ name: "face", maxCount: 1 }, { name: "logo", maxCount: 1 }]),
  async (req, res, next) => {
    try {
      const parsed = BatchSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() });

      const files = req.files as { [field: string]: Express.Multer.File[] } | undefined;
      const faceFile = files?.face?.[0];
      const logoFile = files?.logo?.[0];
      const userId = req.auth?.userId;

      const input = await buildPipelineInput(parsed.data, faceFile, logoFile, userId);

      const jobIds: string[] = [];
      for (let i = 0; i < parsed.data.count; i++) {
        let projectId: string | undefined;
        if (userId && hasDB()) {
          await debitForGeneration(userId, env.generationCreditCost, "batch_generation", `${input.title} (batch ${i + 1})`);
          const project = await createProject(userId, `${input.title} #${i + 1}`, input, parsed.data.brandKitId);
          projectId = project.id;
        }
        jobIds.push(await startGenerationJob(input, { userId, projectId }));
      }
      if (userId && hasDB()) await logUsage(userId, "batch_generation", { count: parsed.data.count, niche: input.niche });

      res.status(202).json({ jobIds });
    } catch (err) {
      next(err);
    }
  },
);

router.get("/generate/:jobId/events", async (req, res) => {
  const { jobId } = req.params;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  if (hasQueue()) {
    const events = generationQueueEvents();
    const job = await generationQueue().getJob(jobId);
    if (!job) return res.status(404).end();

    const state = await job.getState();
    if (state === "completed") {
      res.write(`data: ${JSON.stringify({ stage: "done", message: "Complete", progress: 1, data: job.returnvalue })}\n\n`);
      return res.end();
    }
    if (state === "failed") {
      res.write(`data: ${JSON.stringify({ stage: "error", message: job.failedReason ?? "Job failed", progress: 1 })}\n\n`);
      return res.end();
    }

    const onProgress = ({ jobId: evtJobId, data }: { jobId: string; data: unknown }) => {
      if (evtJobId !== jobId || res.writableEnded) return;
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };
    const onCompleted = async ({ jobId: evtJobId }: { jobId: string; returnvalue: unknown }) => {
      if (evtJobId !== jobId || res.writableEnded) return;
      const finished = await generationQueue().getJob(jobId);
      res.write(`data: ${JSON.stringify({ stage: "done", message: "Complete", progress: 1, data: finished?.returnvalue })}\n\n`);
      res.end();
    };
    const onFailed = ({ jobId: evtJobId, failedReason }: { jobId: string; failedReason: string }) => {
      if (evtJobId !== jobId || res.writableEnded) return;
      res.write(`data: ${JSON.stringify({ stage: "error", message: failedReason, progress: 1 })}\n\n`);
      res.end();
    };

    events.on("progress", onProgress);
    events.on("completed", onCompleted);
    events.on("failed", onFailed);
    req.on("close", () => {
      events.off("progress", onProgress);
      events.off("completed", onCompleted);
      events.off("failed", onFailed);
    });
    return;
  }

  const job = inMemoryJobs.get(jobId);
  if (!job) return res.status(404).end();

  for (const event of job.events) {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  }
  if (job.done) return res.end();

  const listener = (event: PipelineProgressEvent) => {
    if (res.writableEnded) return;
    res.write(`data: ${JSON.stringify(event)}\n\n`);
    if (event.stage === "done" || event.stage === "error") {
      job.subscribers.delete(listener);
      res.end();
    }
  };
  job.subscribers.add(listener);
  req.on("close", () => job.subscribers.delete(listener));
});

router.get("/generate/:jobId/result", async (req, res) => {
  const { jobId } = req.params;

  if (hasQueue()) {
    const job = await generationQueue().getJob(jobId);
    if (!job) return res.status(404).json({ error: "Job not found" });
    const state = await job.getState();
    if (state === "failed") return res.status(500).json({ error: job.failedReason ?? "Job failed" });
    if (state !== "completed") return res.status(202).json({ status: "running" });
    return res.json(job.returnvalue);
  }

  const job = inMemoryJobs.get(jobId);
  if (!job) return res.status(404).json({ error: "Job not found" });
  if (job.error) return res.status(500).json({ error: job.error });
  if (!job.done || !job.result) return res.status(202).json({ status: "running" });
  res.json(job.result);
});

/** Serves generated/exported image files, scoped to the configured output directory. */
router.get("/files/:runId/:folder/:filename", (req, res) => {
  const { runId, folder, filename } = req.params;
  if ([runId, folder, filename].some((p) => p.includes("..") || p.includes("/"))) {
    return res.status(400).end();
  }
  const filePath = path.join(env.outputDir, runId, folder, filename);
  if (!filePath.startsWith(env.outputDir)) return res.status(400).end();
  res.sendFile(filePath, (err) => {
    if (err) res.status(404).end();
  });
});

router.get("/files/:runId/:filename", (req, res) => {
  const { runId, filename } = req.params;
  if ([runId, filename].some((p) => p.includes("..") || p.includes("/"))) {
    return res.status(400).end();
  }
  const filePath = path.join(env.outputDir, runId, filename);
  if (!filePath.startsWith(env.outputDir)) return res.status(400).end();
  res.sendFile(filePath, (err) => {
    if (err) res.status(404).end();
  });
});

export { startGenerationJob, buildPipelineInput };
export default router;

import { Router } from "express";
import { z } from "zod";
import type { PipelineInput, RegenerationScope } from "@thumbnail-ai/shared";
import { env, hasDB } from "../config/env.js";
import { optionalAuth } from "../modules/auth/middleware.js";
import { debitForGeneration } from "../db/repositories/creditRepository.js";
import { createProject, getRunById } from "../db/repositories/projectRepository.js";
import { logUsage } from "../db/repositories/usageLogRepository.js";
import { startGenerationJob } from "./generate.js";

const router = Router();

const SCOPE_HINTS: Record<Exclude<RegenerationScope, "all">, string> = {
  background: "Regenerate ONLY the background/setting of the thumbnail — keep the same subject, headline text, and color palette.",
  text: "Regenerate ONLY the headline/subheadline wording and placement — keep the same visual composition and background.",
  colors: "Regenerate ONLY the color palette and grading — keep the same subject, composition, and headline wording.",
  composition: "Regenerate ONLY the layout/composition (subject placement, framing, empty space) — keep the same headline and color palette.",
};

const RegenerateSchema = z.object({
  scope: z.enum(["all", "background", "text", "colors", "composition"]).default("all"),
});

/**
 * Regeneration Engine. This re-runs the full pipeline (not a partial LangGraph
 * re-entry) but scopes it with an explicit instruction the Prompt Optimizer
 * folds into every concept's optimizedPrompt, so a "background only" request
 * concretely only varies the background across the new set of concepts while
 * everything else in the brief stays pinned. This keeps regeneration wired
 * through the exact same, already-hardened graph as a normal generation.
 */
router.post("/generate/:runId/regenerate", optionalAuth, async (req, res, next) => {
  try {
    const parsed = RegenerateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() });
    if (!hasDB()) return res.status(503).json({ error: "Regeneration requires DATABASE_URL to look up the prior run" });

    const priorRun = await getRunById(req.params.runId);
    if (!priorRun) return res.status(404).json({ error: "Run not found" });

    const priorResult = priorRun.resultJson as unknown as { input: PipelineInput } | null;
    if (!priorResult?.input) return res.status(409).json({ error: "Prior run has no stored input to regenerate from" });

    const scope = parsed.data.scope;
    const input: PipelineInput = {
      ...priorResult.input,
      description:
        scope === "all"
          ? priorResult.input.description
          : [priorResult.input.description, SCOPE_HINTS[scope]].filter(Boolean).join("\n\n"),
    };

    const userId = req.auth?.userId;
    let projectId: string | undefined;
    if (userId && hasDB()) {
      await debitForGeneration(userId, env.generationCreditCost, "regeneration", `${input.title} (regen: ${scope})`);
      const project = await createProject(userId, `${input.title} (regen: ${scope})`, input);
      projectId = project.id;
      await logUsage(userId, "regeneration", { scope, parentRunId: priorRun.id });
    }

    const jobId = await startGenerationJob(input, {
      userId,
      projectId,
      regenerationScope: scope,
      parentRunId: priorRun.id,
    });
    res.status(202).json({ jobId, projectId });
  } catch (err) {
    next(err);
  }
});

export default router;

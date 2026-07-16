import { Router } from "express";
import { z } from "zod";
import { hasDB, env } from "../config/env.js";
import { requireAdmin, requireAuth } from "../modules/auth/middleware.js";
import { countUsers, listUsersAdmin, toPublicUser } from "../db/repositories/userRepository.js";
import { addCreditEntry, getCreditBalance } from "../db/repositories/creditRepository.js";
import { getCostSummary, listUsageLogsAdmin } from "../db/repositories/usageLogRepository.js";
import {
  createPromptTemplate,
  deletePromptTemplate,
  getSetting,
  listPromptTemplates,
  setSetting,
  updatePromptTemplate,
} from "../db/repositories/adminRepository.js";

const router = Router();

router.use((req, res, next) => {
  if (!hasDB()) return res.status(503).json({ error: "Admin panel is unavailable: DATABASE_URL is not configured" });
  next();
});
router.use(requireAuth, requireAdmin);

// --- Users ---
router.get("/users", async (req, res) => {
  const skip = Number(req.query.skip ?? 0);
  const take = Math.min(100, Number(req.query.take ?? 25));
  const [users, total] = await Promise.all([listUsersAdmin({ skip, take }), countUsers()]);
  res.json({ users: await Promise.all(users.map(toPublicUser)), total });
});

const GrantCreditsSchema = z.object({ amount: z.number().int(), note: z.string().max(200).optional() });

router.post("/users/:id/credits", async (req, res) => {
  const parsed = GrantCreditsSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });
  await addCreditEntry(req.params.id, parsed.data.amount, "admin_grant", parsed.data.note);
  const balance = await getCreditBalance(req.params.id);
  res.json({ balance });
});

// --- Usage logs & cost monitoring ---
router.get("/usage-logs", async (req, res) => {
  const skip = Number(req.query.skip ?? 0);
  const take = Math.min(200, Number(req.query.take ?? 50));
  const logs = await listUsageLogsAdmin({ skip, take });
  res.json(
    logs.map((l) => ({
      id: l.id,
      userId: l.userId,
      userEmail: l.user.email,
      action: l.action,
      metadata: l.metadata ?? undefined,
      costUsd: l.costUsd ?? undefined,
      createdAt: l.createdAt.toISOString(),
    })),
  );
});

router.get("/cost-summary", async (_req, res) => {
  res.json(await getCostSummary());
});

// --- AI model settings ---
const AI_SETTINGS_KEY = "ai_model_settings";

router.get("/settings", async (_req, res) => {
  const overrides = await getSetting(AI_SETTINGS_KEY, {});
  res.json({
    anthropicModel: env.anthropicModel,
    imageProvider: env.imageProvider,
    generationCreditCost: env.generationCreditCost,
    signupBonusCredits: env.signupBonusCredits,
    ...overrides,
  });
});

const SettingsSchema = z.object({
  anthropicModel: z.string().optional(),
  imageProvider: z.enum(["mock", "replicate-flux", "stability-sdxl"]).optional(),
  generationCreditCost: z.number().int().positive().optional(),
  signupBonusCredits: z.number().int().nonnegative().optional(),
});

router.patch("/settings", async (req, res) => {
  const parsed = SettingsSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() });
  const existing = await getSetting(AI_SETTINGS_KEY, {});
  const merged = { ...existing, ...parsed.data };
  await setSetting(AI_SETTINGS_KEY, merged);
  res.json(merged);
});

// --- Prompt templates ---
router.get("/prompt-templates", async (_req, res) => {
  res.json(await listPromptTemplates());
});

const PromptTemplateSchema = z.object({
  name: z.string().min(1).max(120),
  stage: z.enum(["requirement_analysis", "prompt_optimization", "ctr_prediction", "chat"]),
  template: z.string().min(1).max(8000),
  isActive: z.boolean().optional(),
});

router.post("/prompt-templates", async (req, res) => {
  const parsed = PromptTemplateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() });
  res.status(201).json(await createPromptTemplate(parsed.data));
});

router.patch("/prompt-templates/:id", async (req, res) => {
  const parsed = PromptTemplateSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });
  res.json(await updatePromptTemplate(req.params.id, parsed.data));
});

router.delete("/prompt-templates/:id", async (req, res) => {
  await deletePromptTemplate(req.params.id);
  res.status(204).end();
});

export default router;

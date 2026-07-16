import { Router } from "express";
import { z } from "zod";
import { FONTS, STYLES } from "@thumbnail-ai/shared";
import { hasDB } from "../config/env.js";
import { requireAuth } from "../modules/auth/middleware.js";
import {
  createBrandKit,
  deleteBrandKit,
  getBrandKitForUser,
  listBrandKitsForUser,
  toPublicBrandKit,
  updateBrandKit,
} from "../db/repositories/brandKitRepository.js";

const router = Router();

router.use((req, res, next) => {
  if (!hasDB()) return res.status(503).json({ error: "Brand kit is unavailable: DATABASE_URL is not configured" });
  next();
});
router.use(requireAuth);

const BrandKitSchema = z.object({
  name: z.string().min(1).max(80).default("Default"),
  logoUrl: z.string().url().optional(),
  watermarkUrl: z.string().url().optional(),
  brandColors: z.array(z.string().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/)).max(8).default([]),
  preferredFont: z.enum(FONTS).optional(),
  preferredStyle: z.enum(STYLES).optional(),
});

router.get("/", async (req, res) => {
  const kits = await listBrandKitsForUser(req.auth!.userId);
  res.json(kits.map(toPublicBrandKit));
});

router.post("/", async (req, res) => {
  const parsed = BrandKitSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() });
  const kit = await createBrandKit(req.auth!.userId, parsed.data);
  res.status(201).json(toPublicBrandKit(kit));
});

router.patch("/:id", async (req, res) => {
  const parsed = BrandKitSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() });
  const existing = await getBrandKitForUser(req.params.id, req.auth!.userId);
  if (!existing) return res.status(404).json({ error: "Brand kit not found" });
  await updateBrandKit(req.params.id, req.auth!.userId, parsed.data);
  const updated = await getBrandKitForUser(req.params.id, req.auth!.userId);
  res.json(toPublicBrandKit(updated!));
});

router.delete("/:id", async (req, res) => {
  await deleteBrandKit(req.params.id, req.auth!.userId);
  res.status(204).end();
});

export default router;

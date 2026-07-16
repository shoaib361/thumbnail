import { Router } from "express";
import { hasDB } from "../config/env.js";
import { requireAuth } from "../modules/auth/middleware.js";
import { getProjectForUser, listHistoryForUser, listProjectsForUser } from "../db/repositories/projectRepository.js";

const router = Router();

router.use((req, res, next) => {
  if (!hasDB()) return res.status(503).json({ error: "Projects are unavailable: DATABASE_URL is not configured" });
  next();
});
router.use(requireAuth);

router.get("/", async (req, res) => {
  const projects = await listProjectsForUser(req.auth!.userId);
  res.json(
    projects.map((p) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      input: p.input,
      brandKitId: p.brandKitId ?? undefined,
      latestRunId: p.generationRuns[0]?.id,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    })),
  );
});

router.get("/history", async (req, res) => {
  const runs = await listHistoryForUser(req.auth!.userId);
  res.json(
    runs.map((r) => ({
      id: r.id,
      projectId: r.projectId,
      projectTitle: r.project.title,
      jobId: r.jobId,
      status: r.status,
      bestThumbnailUrl: r.thumbnails[0]?.storageKey,
      ctrScore: r.thumbnails[0]?.ctrScore,
      createdAt: r.createdAt.toISOString(),
    })),
  );
});

router.get("/:id", async (req, res) => {
  const project = await getProjectForUser(req.params.id, req.auth!.userId);
  if (!project) return res.status(404).json({ error: "Project not found" });
  res.json({
    id: project.id,
    title: project.title,
    status: project.status,
    input: project.input,
    brandKitId: project.brandKitId ?? undefined,
    runs: project.generationRuns.map((r) => ({
      id: r.id,
      jobId: r.jobId,
      status: r.status,
      result: r.resultJson ?? undefined,
      errorMessage: r.errorMessage ?? undefined,
      createdAt: r.createdAt.toISOString(),
    })),
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  });
});

export default router;

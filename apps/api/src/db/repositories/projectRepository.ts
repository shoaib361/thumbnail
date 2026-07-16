import path from "node:path";
import type { PipelineInput, PipelineResult, ProjectStatus } from "@thumbnail-ai/shared";
import { prisma } from "../client.js";
import { env } from "../../config/env.js";

function relativeKey(absolutePath: string): string {
  return path.relative(env.outputDir, absolutePath).split(path.sep).join("/");
}

export function createProject(userId: string, title: string, input: PipelineInput, brandKitId?: string) {
  return prisma.project.create({
    data: { userId, title, input: input as object, brandKitId, status: "queued" },
  });
}

export function createGenerationRun(projectId: string, jobId: string) {
  return prisma.generationRun.create({ data: { projectId, jobId, status: "queued" } });
}

export async function markGenerationRunning(jobId: string) {
  await prisma.generationRun.updateMany({ where: { jobId }, data: { status: "running" } });
}

export async function persistGenerationResult(projectId: string, jobId: string, result: PipelineResult) {
  const run = await prisma.generationRun.update({
    where: { jobId },
    data: { status: "done", resultJson: result as unknown as object },
  });

  await prisma.thumbnail.createMany({
    data: result.ranked.map((r) => ({
      generationRunId: run.id,
      conceptId: r.concept.id,
      storageKey: relativeKey(r.thumbnail.filePath),
      rank: r.rank,
      overallScore: r.scores.overall,
      ctrScore: r.ctr.score,
      isBest: r.rank === 1,
      headline: r.concept.headline,
    })),
  });

  await prisma.project.update({ where: { id: projectId }, data: { status: "done" } });
  return run;
}

export async function markGenerationFailed(jobId: string, errorMessage: string) {
  const run = await prisma.generationRun.update({
    where: { jobId },
    data: { status: "error", errorMessage },
  });
  await prisma.project.update({ where: { id: run.projectId }, data: { status: "error" } });
  return run;
}

export function listProjectsForUser(userId: string, take = 50) {
  return prisma.project.findMany({
    where: { userId },
    include: { generationRuns: { orderBy: { createdAt: "desc" }, take: 1 } },
    orderBy: { updatedAt: "desc" },
    take,
  });
}

export function getProjectForUser(projectId: string, userId: string) {
  return prisma.project.findFirst({
    where: { id: projectId, userId },
    include: { generationRuns: { orderBy: { createdAt: "desc" }, include: { thumbnails: true } } },
  });
}

export function listHistoryForUser(userId: string, take = 100) {
  return prisma.generationRun.findMany({
    where: { project: { userId } },
    include: { project: true, thumbnails: { where: { isBest: true } } },
    orderBy: { createdAt: "desc" },
    take,
  });
}

export function getRunByJobId(jobId: string) {
  return prisma.generationRun.findUnique({ where: { jobId }, include: { project: true } });
}

export function getRunById(runId: string) {
  return prisma.generationRun.findUnique({ where: { id: runId }, include: { project: true } });
}

export type { ProjectStatus };

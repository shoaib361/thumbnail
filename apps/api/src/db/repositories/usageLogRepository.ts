import { prisma } from "../client.js";

export function logUsage(userId: string, action: string, metadata?: Record<string, unknown>, costUsd?: number) {
  return prisma.usageLogEntry.create({ data: { userId, action, metadata: metadata as object, costUsd } });
}

export function listUsageLogsAdmin(params: { skip: number; take: number }) {
  return prisma.usageLogEntry.findMany({
    skip: params.skip,
    take: params.take,
    orderBy: { createdAt: "desc" },
    include: { user: { select: { email: true, name: true } } },
  });
}

export async function getCostSummary() {
  const logs = await prisma.usageLogEntry.findMany({
    where: { action: { in: ["generation", "batch_generation", "regeneration"] } },
    select: { action: true, costUsd: true, createdAt: true, metadata: true },
  });

  const totalGenerations = logs.length;
  const totalEstimatedCostUsd = logs.reduce((sum, l) => sum + (l.costUsd ?? 0), 0);

  const byNiche: Record<string, number> = {};
  for (const log of logs) {
    const niche = (log.metadata as Record<string, unknown> | null)?.niche;
    if (typeof niche === "string") byNiche[niche] = (byNiche[niche] ?? 0) + 1;
  }

  const byDayMap = new Map<string, { generations: number; costUsd: number }>();
  for (const log of logs) {
    const date = log.createdAt.toISOString().slice(0, 10);
    const entry = byDayMap.get(date) ?? { generations: 0, costUsd: 0 };
    entry.generations += 1;
    entry.costUsd += log.costUsd ?? 0;
    byDayMap.set(date, entry);
  }
  const byDay = [...byDayMap.entries()]
    .map(([date, v]) => ({ date, ...v }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const creditsAgg = await prisma.creditLedgerEntry.aggregate({
    where: { amount: { lt: 0 } },
    _sum: { amount: true },
  });

  return {
    totalGenerations,
    totalCreditsSpent: Math.abs(creditsAgg._sum.amount ?? 0),
    totalEstimatedCostUsd,
    byNiche,
    byDay,
  };
}

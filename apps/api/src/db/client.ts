import { PrismaClient } from "@prisma/client";
import { hasDB } from "../config/env.js";

/**
 * Singleton Prisma client. Only instantiated when DATABASE_URL is configured —
 * every call site must guard with hasDB() first (same pattern as hasLLM()/hasQueue()),
 * so the API keeps working against in-memory job state when no DB is wired up yet.
 */
export const prisma = hasDB() ? new PrismaClient() : (undefined as unknown as PrismaClient);

export async function disconnectDB(): Promise<void> {
  if (hasDB()) await prisma.$disconnect();
}

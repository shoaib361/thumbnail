import type { CreditReason } from "@thumbnail-ai/shared";
import { prisma } from "../client.js";
import { env } from "../../config/env.js";

export async function getCreditBalance(userId: string): Promise<number> {
  const agg = await prisma.creditLedgerEntry.aggregate({ where: { userId }, _sum: { amount: true } });
  return agg._sum.amount ?? 0;
}

export async function addCreditEntry(userId: string, amount: number, reason: CreditReason, note?: string) {
  return prisma.creditLedgerEntry.create({ data: { userId, amount, reason, note } });
}

export function grantSignupBonus(userId: string) {
  return addCreditEntry(userId, env.signupBonusCredits, "signup_bonus", "Welcome bonus");
}

/**
 * Atomically debits credits for a generation. Throws InsufficientCreditsError if the
 * balance would go negative — callers should catch this and return 402 to the client.
 */
export async function debitForGeneration(userId: string, amount: number, reason: CreditReason, note?: string) {
  return prisma.$transaction(async (tx) => {
    const agg = await tx.creditLedgerEntry.aggregate({ where: { userId }, _sum: { amount: true } });
    const balance = agg._sum.amount ?? 0;
    if (balance < amount) throw new InsufficientCreditsError(balance, amount);
    return tx.creditLedgerEntry.create({ data: { userId, amount: -amount, reason, note } });
  });
}

export class InsufficientCreditsError extends Error {
  constructor(
    public balance: number,
    public required: number,
  ) {
    super(`Insufficient credits: balance ${balance}, required ${required}`);
    this.name = "InsufficientCreditsError";
  }
}

export function listLedgerForUser(userId: string, take = 50) {
  return prisma.creditLedgerEntry.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take });
}

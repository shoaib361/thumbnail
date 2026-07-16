import type { User as PrismaUser } from "@prisma/client";
import type { User } from "@thumbnail-ai/shared";
import { prisma } from "../client.js";
import { getCreditBalance } from "./creditRepository.js";

export async function toPublicUser(user: PrismaUser): Promise<User> {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    avatarUrl: user.avatarUrl ?? undefined,
    creditBalance: await getCreditBalance(user.id),
    createdAt: user.createdAt.toISOString(),
  };
}

export function findUserByEmail(email: string) {
  return prisma.user.findUnique({ where: { email: email.toLowerCase() } });
}

export function findUserById(id: string) {
  return prisma.user.findUnique({ where: { id } });
}

export function createUserWithPassword(input: { email: string; name: string; passwordHash: string }) {
  return prisma.user.create({
    data: { email: input.email.toLowerCase(), name: input.name, passwordHash: input.passwordHash },
  });
}

export async function findOrCreateOAuthUser(input: {
  provider: "google" | "github";
  providerUserId: string;
  email: string;
  name: string;
  avatarUrl?: string;
}): Promise<{ user: PrismaUser; isNew: boolean }> {
  const existingAccount = await prisma.oAuthAccount.findUnique({
    where: { provider_providerUserId: { provider: input.provider, providerUserId: input.providerUserId } },
    include: { user: true },
  });
  if (existingAccount) return { user: existingAccount.user, isNew: false };

  const existingByEmail = await findUserByEmail(input.email);
  if (existingByEmail) {
    await prisma.oAuthAccount.create({
      data: { userId: existingByEmail.id, provider: input.provider, providerUserId: input.providerUserId },
    });
    return { user: existingByEmail, isNew: false };
  }

  const user = await prisma.user.create({
    data: {
      email: input.email.toLowerCase(),
      name: input.name,
      avatarUrl: input.avatarUrl,
      oauthAccounts: { create: { provider: input.provider, providerUserId: input.providerUserId } },
    },
  });
  return { user, isNew: true };
}

export function listUsersAdmin(params: { skip: number; take: number }) {
  return prisma.user.findMany({
    skip: params.skip,
    take: params.take,
    orderBy: { createdAt: "desc" },
  });
}

export function countUsers() {
  return prisma.user.count();
}

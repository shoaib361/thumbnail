import type { BrandKit, FontName, Style } from "@thumbnail-ai/shared";
import type { BrandKit as PrismaBrandKit } from "@prisma/client";
import { prisma } from "../client.js";

export function toPublicBrandKit(kit: PrismaBrandKit): BrandKit {
  return {
    id: kit.id,
    userId: kit.userId,
    name: kit.name,
    logoUrl: kit.logoUrl ?? undefined,
    watermarkUrl: kit.watermarkUrl ?? undefined,
    brandColors: kit.brandColors,
    preferredFont: (kit.preferredFont as FontName | null) ?? undefined,
    preferredStyle: (kit.preferredStyle as Style | null) ?? undefined,
    createdAt: kit.createdAt.toISOString(),
    updatedAt: kit.updatedAt.toISOString(),
  };
}

export function listBrandKitsForUser(userId: string) {
  return prisma.brandKit.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });
}

export function getBrandKitForUser(id: string, userId: string) {
  return prisma.brandKit.findFirst({ where: { id, userId } });
}

export function createBrandKit(
  userId: string,
  input: { name: string; logoUrl?: string; watermarkUrl?: string; brandColors: string[]; preferredFont?: string; preferredStyle?: string },
) {
  return prisma.brandKit.create({ data: { userId, ...input } });
}

export function updateBrandKit(
  id: string,
  userId: string,
  input: Partial<{ name: string; logoUrl: string; watermarkUrl: string; brandColors: string[]; preferredFont: string; preferredStyle: string }>,
) {
  return prisma.brandKit.updateMany({ where: { id, userId }, data: input });
}

export function deleteBrandKit(id: string, userId: string) {
  return prisma.brandKit.deleteMany({ where: { id, userId } });
}

import { prisma } from "../client.js";

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await prisma.adminSetting.findUnique({ where: { key } });
  return row ? (row.value as T) : fallback;
}

export function setSetting(key: string, value: unknown) {
  return prisma.adminSetting.upsert({
    where: { key },
    create: { key, value: value as object },
    update: { value: value as object },
  });
}

export function listPromptTemplates() {
  return prisma.promptTemplate.findMany({ orderBy: [{ stage: "asc" }, { name: "asc" }] });
}

export function createPromptTemplate(input: { name: string; stage: string; template: string; isActive?: boolean }) {
  return prisma.promptTemplate.create({ data: input });
}

export function updatePromptTemplate(id: string, input: Partial<{ name: string; template: string; isActive: boolean }>) {
  return prisma.promptTemplate.update({ where: { id }, data: input });
}

export function deletePromptTemplate(id: string) {
  return prisma.promptTemplate.delete({ where: { id } });
}

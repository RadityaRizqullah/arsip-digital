import prisma from "@/lib/db"

/** Feature toggles are on unless an Admin has switched them off. */
export async function isFeatureEnabled(
  key: "semantic_search_enabled" | "ai_suggest_enabled"
): Promise<boolean> {
  const row = await prisma.setting.findUnique({ where: { key } })
  return row?.value !== "false"
}

const DEFAULT_STORAGE_LIMIT_GB = 10

/** Storage Limit set by an Admin, in bytes. */
export async function storageLimitBytes(): Promise<number> {
  const row = await prisma.setting.findUnique({ where: { key: "storage_limit_gb" } })
  return Math.round((Number(row?.value) || DEFAULT_STORAGE_LIMIT_GB) * 1024 ** 3)
}

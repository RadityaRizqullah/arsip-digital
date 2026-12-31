import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { apiError, requireUser } from "@/lib/auth"
import {
  EMBEDDING_SETTING_KEYS,
  resolveEffectiveEmbeddingConfig,
  sanitizeSettingsRecord,
} from "@/lib/embedding-config"

const ALLOWED_PATCH_KEYS = new Set(["ai_suggest_enabled", "semantic_search_enabled", "storage_limit_gb"])

async function buildSafeSettingsResponse(role: string) {
  const rows = await prisma.setting.findMany({ orderBy: { key: "asc" } })
  const sanitized = sanitizeSettingsRecord(rows, role)
  const rawMap = Object.fromEntries(rows.map((r) => [r.key, r.value]))
  const effective = resolveEffectiveEmbeddingConfig(rawMap, process.env)

  sanitized.embedding_effective_provider = effective.provider
  sanitized.embedding_effective_model = effective.model
  sanitized.embedding_effective_dimensions = String(effective.dimensions)

  if (role === "admin") {
    sanitized.embedding_effective_base_url = effective.baseUrl
    sanitized.embedding_has_api_key = String(effective.hasApiKey)
    sanitized.embedding_api_key_masked = effective.apiKeyMasked
    sanitized.embedding_api_key_source = effective.apiKeySource
  }

  return sanitized
}

export async function GET() {
  try {
    const user = await requireUser()
    return NextResponse.json({
      success: true,
      settings: await buildSafeSettingsResponse(user.role),
    })
  } catch (error) {
    return apiError(error)
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireUser(["admin"])
    const updates = (await req.json()) as Record<string, unknown>

    const entries = Object.entries(updates)
    for (const [key, value] of entries) {
      if (Object.values(EMBEDDING_SETTING_KEYS).includes(key as never)) {
        return NextResponse.json(
          { success: false, error: "Gunakan /api/admin/embeddings/config untuk mengubah pengaturan embedding." },
          { status: 400 }
        )
      }
      if (!ALLOWED_PATCH_KEYS.has(key)) {
        return NextResponse.json(
          { success: false, error: `Pengaturan '${key}' tidak diizinkan.` },
          { status: 400 }
        )
      }
      if (key === "storage_limit_gb" && !(Number(String(value)) > 0 && Number.isFinite(Number(String(value))))) {
        return NextResponse.json(
          { success: false, error: "Batas penyimpanan harus berupa angka lebih dari 0 GB." },
          { status: 400 }
        )
      }
    }

    await prisma.$transaction(
      entries.map(([key, value]) =>
        prisma.setting.upsert({
          where: { key },
          create: { key, value: String(value) },
          update: { value: String(value), updatedAt: new Date() },
        })
      )
    )

    return NextResponse.json({
      success: true,
      settings: await buildSafeSettingsResponse(user.role),
    })
  } catch (error) {
    return apiError(error)
  }
}

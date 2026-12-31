import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { apiError, audit, requireUser } from "@/lib/auth"
import { maskApiKey, normalizeOpenAIBaseUrl, sameNormalizedBaseUrl } from "@/lib/embedding-config"
import {
  AI_SUGGEST_SETTING_KEYS,
  getLlmSettings,
  resolveLlmConfig,
  suggestDocumentMetadata,
  type LlmConfig,
} from "@/lib/llm"

export const dynamic = "force-dynamic"

const SAMPLE_TEXT =
  "SURAT KETERANGAN DOMISILI Nomor: 470/001/2024. Menerangkan bahwa Budi Santoso berdomisili di kelurahan ini. 12 Januari 2024."

const badRequest = (error: string) => NextResponse.json({ success: false, error }, { status: 400 })

const toPublic = ({ apiKey, ...config }: LlmConfig) => ({ ...config, apiKeyMasked: maskApiKey(apiKey) })

export async function GET() {
  try {
    await requireUser(["admin"])
    return NextResponse.json({ success: true, config: toPublic(resolveLlmConfig(await getLlmSettings())) })
  } catch (error) {
    return apiError(error)
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await requireUser(["admin"])
    const body = (await req.json()) as Record<string, unknown>
    const text = (key: string) => (typeof body[key] === "string" ? body[key].trim() : "")

    let baseUrl: string
    try {
      baseUrl = normalizeOpenAIBaseUrl(text("baseUrl").replace(/\/chat\/completions\/*$/, ""))
    } catch (err) {
      return badRequest(err instanceof Error ? err.message : "Base URL tidak valid.")
    }
    const model = text("model")
    if (!model) return badRequest("Model wajib diisi.")

    const current = await getLlmSettings()
    // A saved key stays with its provider: it is never sent to a different base URL.
    const savedKey = sameNormalizedBaseUrl(baseUrl, current[AI_SUGGEST_SETTING_KEYS.baseUrl] ?? "")
      ? current[AI_SUGGEST_SETTING_KEYS.apiKey]
      : ""
    const next = {
      [AI_SUGGEST_SETTING_KEYS.baseUrl]: baseUrl,
      [AI_SUGGEST_SETTING_KEYS.model]: model,
      [AI_SUGGEST_SETTING_KEYS.apiKey]: text("apiKey") || savedKey || "",
    }
    const config = resolveLlmConfig(next)

    // Run the real suggestion once, so only a provider that works gets saved.
    try {
      await suggestDocumentMetadata(SAMPLE_TEXT, config)
    } catch (err) {
      return badRequest(`Gagal memverifikasi provider: ${err instanceof Error ? err.message : String(err)}`)
    }

    await prisma.$transaction(
      Object.entries(next).map(([key, value]) =>
        prisma.setting.upsert({
          where: { key },
          create: { key, value },
          update: { value, updatedAt: new Date() },
        })
      )
    )
    await audit(user, "update", "Konfigurasi AI Suggest", model, `Provider OpenAI-compatible (${baseUrl}, ${model})`, req)

    return NextResponse.json({ success: true, config: toPublic(config) })
  } catch (error) {
    return apiError(error)
  }
}

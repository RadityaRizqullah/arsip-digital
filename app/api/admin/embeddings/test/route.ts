import { NextRequest, NextResponse } from "next/server"
import { apiError, requireUser } from "@/lib/auth"
import { normalizeOpenAIBaseUrl, resolveOpenAIApiKeyForInput } from "@/lib/embedding-config"
import { getActiveEmbeddingConfig, testOpenAICompatibleEmbedding } from "@/lib/embedding"

export const dynamic = "force-dynamic"

export async function POST(req: NextRequest) {
  try {
    await requireUser(["admin"])
    const body = (await req.json()) as {
      baseUrl?: string
      model?: string
      apiKey?: string
    }

    let baseUrl: string
    try {
      baseUrl = normalizeOpenAIBaseUrl(body.baseUrl ?? "")
    } catch (err) {
      return NextResponse.json(
        { success: false, error: err instanceof Error ? err.message : "Base URL tidak valid." },
        { status: 400 }
      )
    }

    const model = (body.model ?? "").trim()
    if (!model) {
      return NextResponse.json(
        { success: false, error: "Model ID wajib diisi." },
        { status: 400 }
      )
    }

    const current = await getActiveEmbeddingConfig()
    const effectiveKey = resolveOpenAIApiKeyForInput({
      baseUrl,
      incomingApiKey: typeof body.apiKey === "string" ? body.apiKey : "",
      currentConfig: current,
    })

    try {
      const result = await testOpenAICompatibleEmbedding({
        baseUrl,
        apiKey: effectiveKey,
        model,
      })
      return NextResponse.json({
        success: true,
        dimensions: result.dimensions,
        latencyMs: result.latencyMs,
        dimensionChanged: result.dimensions !== current.dimensions,
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return NextResponse.json({ success: false, error: msg }, { status: 400 })
    }
  } catch (error) {
    return apiError(error)
  }
}

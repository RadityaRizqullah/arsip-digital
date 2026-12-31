import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { apiError, audit, requireUser } from "@/lib/auth"
import {
  EMBEDDING_SETTING_KEYS,
  getLocalModelSpec,
  LOCAL_EMBEDDING_MODELS,
  normalizeOpenAIBaseUrl,
  resolveOpenAIApiKeyForInput,
  sameNormalizedBaseUrl,
  toPublicEmbeddingConfig,
  type EmbeddingProvider,
} from "@/lib/embedding-config"
import {
  fetchLocalModelsStatus,
  getActiveEmbeddingConfig,
  testOpenAICompatibleEmbedding,
  type LocalModelRuntimeStatus,
} from "@/lib/embedding"
import { getLatestReindexJob } from "@/lib/embedding-reindex"
import { getArchiveEmbeddingStats } from "@/lib/semantic-index"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    await requireUser(["admin"])
    const config = await getActiveEmbeddingConfig()
    const [stats, reindexJob] = await Promise.all([
      getArchiveEmbeddingStats(config),
      getLatestReindexJob(),
    ])

    let localModels: LocalModelRuntimeStatus[] = []
    let localServiceReachable = true
    try {
      localModels = await fetchLocalModelsStatus()
    } catch {
      localServiceReachable = false
    }

    return NextResponse.json({
      success: true,
      config: toPublicEmbeddingConfig(config),
      localCatalog: LOCAL_EMBEDDING_MODELS,
      localModels,
      localServiceReachable,
      archiveStats: stats,
      reindexJob,
    })
  } catch (error) {
    return apiError(error)
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await requireUser(["admin"])
    const body = (await req.json()) as {
      provider?: EmbeddingProvider
      localModel?: string
      baseUrl?: string
      model?: string
      apiKey?: string
      clearApiKey?: boolean
    }

    const provider = body.provider
    if (provider !== "local" && provider !== "openai_compatible") {
      return NextResponse.json(
        { success: false, error: "Provider embedding harus 'local' atau 'openai_compatible'." },
        { status: 400 }
      )
    }

    const activeReindex = await getLatestReindexJob()
    if (activeReindex && (activeReindex.status === "queued" || activeReindex.status === "running")) {
      return NextResponse.json(
        {
          success: false,
          error: "Tidak dapat mengubah model embedding saat proses re-embedding sedang berjalan. Hentikan proses terlebih dahulu.",
        },
        { status: 409 }
      )
    }

    const currentConfig = await getActiveEmbeddingConfig()
    const previousDim = currentConfig.dimensions
    const previousModel = currentConfig.model

    if (provider === "local") {
      const localModel = (body.localModel ?? "").trim()
      const spec = getLocalModelSpec(localModel)
      if (!spec) {
        return NextResponse.json(
          { success: false, error: `Model lokal '${localModel}' tidak dikenal.` },
          { status: 400 }
        )
      }

      // Ensure local model weights are downloaded before allowing activation
      let localModels: LocalModelRuntimeStatus[]
      try {
        localModels = await fetchLocalModelsStatus()
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        return NextResponse.json(
          {
            success: false,
            error: `Layanan Python lokal tidak dapat dihubungi. Pastikan python/ocr_service.py aktif. (${msg})`,
          },
          { status: 503 }
        )
      }

      const targetModel = localModels.find((m) => m.model_id === localModel)
      if (!targetModel?.installed) {
        return NextResponse.json(
          {
            success: false,
            error: `Model '${localModel}' belum terpasang. Unduh model terlebih dahulu sebelum mengaktifkannya.`,
          },
          { status: 409 }
        )
      }

      await prisma.$transaction([
        prisma.setting.upsert({
          where: { key: EMBEDDING_SETTING_KEYS.provider },
          create: { key: EMBEDDING_SETTING_KEYS.provider, value: "local" },
          update: { value: "local", updatedAt: new Date() },
        }),
        prisma.setting.upsert({
          where: { key: EMBEDDING_SETTING_KEYS.localModel },
          create: { key: EMBEDDING_SETTING_KEYS.localModel, value: spec.id },
          update: { value: spec.id, updatedAt: new Date() },
        }),
        prisma.setting.upsert({
          where: { key: EMBEDDING_SETTING_KEYS.dimensions },
          create: { key: EMBEDDING_SETTING_KEYS.dimensions, value: String(spec.dimensions) },
          update: { value: String(spec.dimensions), updatedAt: new Date() },
        }),
      ])

      const updatedConfig = await getActiveEmbeddingConfig()
      const archiveStats = await getArchiveEmbeddingStats(updatedConfig)

      await audit(
        user,
        "update",
        "Konfigurasi Embedding",
        spec.id,
        `Beralih ke model lokal ${spec.id} (${spec.dimensions} dim)`,
        req
      )

      return NextResponse.json({
        success: true,
        config: toPublicEmbeddingConfig(updatedConfig),
        dimensionChanged: previousDim !== updatedConfig.dimensions,
        modelChanged: previousModel !== updatedConfig.model,
        archiveStats,
      })
    }

    // OpenAI-compatible provider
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
        { success: false, error: "Model ID wajib diisi untuk provider OpenAI-compatible." },
        { status: 400 }
      )
    }

    const incomingKey = typeof body.apiKey === "string" ? body.apiKey.trim() : ""
    const effectiveApiKey = resolveOpenAIApiKeyForInput({
      baseUrl,
      incomingApiKey: incomingKey,
      clearApiKey: body.clearApiKey,
      currentConfig,
    })

    // Auto-probe `/embeddings` on Save to verify connectivity and detect exact dimensions
    let detectedDim: number
    try {
      const probe = await testOpenAICompatibleEmbedding({
        baseUrl,
        apiKey: effectiveApiKey,
        model,
      })
      detectedDim = probe.dimensions
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return NextResponse.json(
        {
          success: false,
          error: `Gagal memverifikasi endpoint embedding: ${msg}`,
        },
        { status: 400 }
      )
    }

    const ops = [
      prisma.setting.upsert({
        where: { key: EMBEDDING_SETTING_KEYS.provider },
        create: { key: EMBEDDING_SETTING_KEYS.provider, value: "openai_compatible" },
        update: { value: "openai_compatible", updatedAt: new Date() },
      }),
      prisma.setting.upsert({
        where: { key: EMBEDDING_SETTING_KEYS.baseUrl },
        create: { key: EMBEDDING_SETTING_KEYS.baseUrl, value: baseUrl },
        update: { value: baseUrl, updatedAt: new Date() },
      }),
      prisma.setting.upsert({
        where: { key: EMBEDDING_SETTING_KEYS.model },
        create: { key: EMBEDDING_SETTING_KEYS.model, value: model },
        update: { value: model, updatedAt: new Date() },
      }),
      prisma.setting.upsert({
        where: { key: EMBEDDING_SETTING_KEYS.dimensions },
        create: { key: EMBEDDING_SETTING_KEYS.dimensions, value: String(detectedDim) },
        update: { value: String(detectedDim), updatedAt: new Date() },
      }),
    ]

    const baseUrlChanged = !sameNormalizedBaseUrl(baseUrl, currentConfig.baseUrl)
    if (body.clearApiKey || (baseUrlChanged && !incomingKey && currentConfig.apiKeySource === "db")) {
      ops.push(
        prisma.setting.upsert({
          where: { key: EMBEDDING_SETTING_KEYS.apiKey },
          create: { key: EMBEDDING_SETTING_KEYS.apiKey, value: "" },
          update: { value: "", updatedAt: new Date() },
        })
      )
    } else if (incomingKey) {
      ops.push(
        prisma.setting.upsert({
          where: { key: EMBEDDING_SETTING_KEYS.apiKey },
          create: { key: EMBEDDING_SETTING_KEYS.apiKey, value: incomingKey },
          update: { value: incomingKey, updatedAt: new Date() },
        })
      )
    }

    await prisma.$transaction(ops)

    const updatedConfig = await getActiveEmbeddingConfig()
    const archiveStats = await getArchiveEmbeddingStats(updatedConfig)

    await audit(
      user,
      "update",
      "Konfigurasi Embedding",
      model,
      `Konfigurasi OpenAI-compatible (${baseUrl}, ${model}, ${detectedDim} dim)`,
      req
    )

    return NextResponse.json({
      success: true,
      config: toPublicEmbeddingConfig(updatedConfig),
      dimensionChanged: previousDim !== updatedConfig.dimensions,
      modelChanged: previousModel !== updatedConfig.model,
      archiveStats,
    })
  } catch (error) {
    return apiError(error)
  }
}

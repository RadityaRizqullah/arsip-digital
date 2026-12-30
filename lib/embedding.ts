import prisma from "@/lib/db"
import {
  buildEmbeddingsEndpoint,
  EMBEDDING_SETTING_KEYS,
  isOpenRouterUrl,
  resolveEffectiveEmbeddingConfig,
  type EffectiveEmbeddingConfig,
  type EmbeddingProvider,
} from "@/lib/embedding-config"

const getOcrServiceUrl = () =>
  (process.env.OCR_SERVICE_URL ?? "http://127.0.0.1:8765").replace(/\/+$/, "")

export interface EmbeddingResult {
  embedding: number[]
  model: string
  dimensions: number
  provider: EmbeddingProvider
}

export interface LocalModelRuntimeStatus {
  model_id: string
  display_name: string
  description: string
  dimensions: number
  max_length: number
  quantization: string
  status: "not_installed" | "downloading" | "installed" | "error"
  installed: boolean
  loaded: boolean
  downloaded_bytes: number
  total_bytes: number
  progress_percent: number
  current_file: string | null
  error: string | null
}

function friendlyEmbeddingError(status: number, body: string, providerLabel: string): string {
  const isHtml = body.trimStart().startsWith("<")
  let parsedMessage: string | null = null
  if (!isHtml) {
    try {
      const parsed = JSON.parse(body)
      parsedMessage = parsed?.error?.message ?? parsed?.error ?? null
    } catch {
      // ignore
    }
  }

  switch (status) {
    case 401:
      return `${providerLabel}: otorisasi gagal (401) — periksa API key. ${parsedMessage ?? ""}`.trim()
    case 402:
      return `${providerLabel}: saldo/kredit tidak mencukupi (402). ${parsedMessage ?? ""}`.trim()
    case 403:
      return `${providerLabel}: akses ditolak (403). ${parsedMessage ?? ""}`.trim()
    case 429:
      return `${providerLabel}: rate limited (429). Permintaan akan dicoba ulang.`
    case 503:
      return `${providerLabel}: layanan tidak tersedia (503). Permintaan akan dicoba ulang.`
    default:
      return isHtml
        ? `${providerLabel}: menerima respons HTML (HTTP ${status}) — kemungkinan rate-limit atau gangguan jaringan.`
        : `${providerLabel}: HTTP ${status}: ${parsedMessage ?? body.slice(0, 200)}`
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function getActiveEmbeddingConfig(): Promise<EffectiveEmbeddingConfig> {
  const keys = Object.values(EMBEDDING_SETTING_KEYS)
  const rows = await prisma.setting.findMany({
    where: { key: { in: keys } },
    select: { key: true, value: true },
  })
  const settingsMap = Object.fromEntries(rows.map((r) => [r.key, r.value]))
  return resolveEffectiveEmbeddingConfig(settingsMap, process.env)
}

export async function fetchLocalModelsStatus(): Promise<LocalModelRuntimeStatus[]> {
  const response = await fetch(`${getOcrServiceUrl()}/embeddings/models`, {
    method: "GET",
    signal: AbortSignal.timeout(10_000),
  })
  const data = (await response.json()) as {
    success?: boolean
    models?: LocalModelRuntimeStatus[]
    error?: string
  }
  if (!response.ok || !data.success || !Array.isArray(data.models)) {
    throw new Error(data.error ?? `Gagal mengambil status model lokal (HTTP ${response.status})`)
  }
  return data.models
}

export async function startLocalModelInstall(modelId: string): Promise<LocalModelRuntimeStatus> {
  const response = await fetch(`${getOcrServiceUrl()}/embeddings/install`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: modelId }),
    signal: AbortSignal.timeout(15_000),
  })
  const data = (await response.json()) as {
    success?: boolean
    model?: LocalModelRuntimeStatus
    error?: string
  }
  if (!response.ok || !data.success || !data.model) {
    throw new Error(data.error ?? `Gagal memulai unduhan model lokal (HTTP ${response.status})`)
  }
  return data.model
}

export async function requestOpenAICompatibleEmbedding(
  text: string,
  opts: { baseUrl: string; apiKey: string; model: string }
): Promise<number[]> {
  const endpoint = buildEmbeddingsEndpoint(opts.baseUrl)
  const isOpenRouter = isOpenRouterUrl(endpoint)
  const providerLabel = isOpenRouter ? "OpenRouter embedding" : "OpenAI-compatible embedding"

  if (isOpenRouter && !opts.apiKey.trim()) {
    throw new Error("API key untuk OpenRouter belum dikonfigurasi.")
  }

  const MAX_ATTEMPTS = 3
  const RETRYABLE = new Set([429, 503])

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  }
  if (opts.apiKey.trim()) {
    headers.Authorization = `Bearer ${opts.apiKey.trim()}`
  }
  if (isOpenRouter) {
    headers["HTTP-Referer"] = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
  }

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({ model: opts.model, input: text }),
      signal: AbortSignal.timeout(60_000),
    })

    const rawBody = await response.text()

    if (!response.ok) {
      const msg = friendlyEmbeddingError(response.status, rawBody, providerLabel)

      if (RETRYABLE.has(response.status) && attempt < MAX_ATTEMPTS) {
        const retryAfterSec = Number(response.headers.get("Retry-After"))
        const waitMs =
          Number.isFinite(retryAfterSec) && retryAfterSec > 0
            ? retryAfterSec * 1000
            : 1000 * 2 ** (attempt - 1)
        await sleep(waitMs)
        continue
      }

      throw new Error(msg)
    }

    if (rawBody.trimStart().startsWith("<")) {
      throw new Error(
        `${providerLabel}: menerima respons HTML alih-alih JSON (HTTP ${response.status}).`
      )
    }

    let data: { data?: { embedding?: number[] }[]; error?: { message?: string } }
    try {
      data = JSON.parse(rawBody)
    } catch {
      throw new Error(
        `${providerLabel}: gagal mengurai respons JSON. Awal respons: ${rawBody.slice(0, 200)}`
      )
    }

    const vector = data.data?.[0]?.embedding
    if (!Array.isArray(vector) || vector.length === 0) {
      if (data.error) {
        throw new Error(
          `${providerLabel}: error provider: ${data.error.message ?? JSON.stringify(data.error)}`
        )
      }
      throw new Error(`${providerLabel}: struktur respons tidak valid — data[0].embedding kosong`)
    }

    return vector
  }

  throw new Error(`${providerLabel}: gagal setelah ${MAX_ATTEMPTS} percobaan`)
}

async function requestLocalEmbedding(text: string, model: string): Promise<number[]> {
  const ocrUrl = getOcrServiceUrl()
  let response: Response
  try {
    response = await fetch(`${ocrUrl}/embeddings/embed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, input: text }),
      signal: AbortSignal.timeout(120_000),
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    throw new Error(
      `Layanan embedding lokal tidak dapat dihubungi di ${ocrUrl}. Pastikan python/ocr_service.py berjalan. (${msg})`
    )
  }

  const rawBody = await response.text()
  let data: { success?: boolean; embeddings?: number[][]; error?: string }
  try {
    data = JSON.parse(rawBody)
  } catch {
    throw new Error(`Embedding lokal: respons tidak valid (HTTP ${response.status})`)
  }

  if (!response.ok || !data.success || !Array.isArray(data.embeddings?.[0])) {
    throw new Error(data.error ?? `Embedding lokal gagal (HTTP ${response.status})`)
  }

  return data.embeddings[0]
}

export async function testOpenAICompatibleEmbedding(opts: {
  baseUrl: string
  apiKey: string
  model: string
}): Promise<{ dimensions: number; latencyMs: number }> {
  const started = Date.now()
  const vector = await requestOpenAICompatibleEmbedding("uji koneksi embedding dokumen", opts)
  return {
    dimensions: vector.length,
    latencyMs: Date.now() - started,
  }
}

/** Generate an embedding vector along with the model name, dimensions, and provider used. */
export async function generateEmbeddingWithMeta(
  text: string,
  configOverride?: EffectiveEmbeddingConfig
): Promise<EmbeddingResult> {
  const config = configOverride ?? (await getActiveEmbeddingConfig())

  if (config.provider === "local") {
    const embedding = await requestLocalEmbedding(text, config.localModel)
    return {
      embedding,
      model: config.localModel,
      dimensions: embedding.length,
      provider: "local",
    }
  }

  const embedding = await requestOpenAICompatibleEmbedding(text, {
    baseUrl: config.baseUrl,
    apiKey: config.apiKey,
    model: config.model,
  })
  return {
    embedding,
    model: config.model,
    dimensions: embedding.length,
    provider: "openai_compatible",
  }
}

export function buildDocumentText(doc: {
  title: string
  documentNumber: string
  category: string
  year: string
  date: string
  applicantName: string
  applicantNik: string
  rtRw: string
  description: string
  tags: string
  ocrText?: string
}): string {
  const parts = [
    doc.title,
    doc.documentNumber,
    doc.category,
    `Tahun ${doc.year}`,
    doc.date,
    doc.applicantName,
    doc.applicantNik,
    doc.rtRw,
    doc.description,
    doc.tags,
  ]
  if (doc.ocrText) {
    parts.push(doc.ocrText)
  }
  return parts.filter(Boolean).join(" | ")
}

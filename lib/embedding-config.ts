export type EmbeddingProvider = "openai_compatible" | "local"

export const DEFAULT_OPENAI_BASE_URL = "https://openrouter.ai/api/v1"
export const DEFAULT_OPENAI_EMBEDDING_MODEL = "nvidia/nemotron-3-embed-1b:free"
export const DEFAULT_OPENAI_DIMENSIONS = 2048
export const DEFAULT_LOCAL_EMBEDDING_MODEL = "BAAI/bge-m3"

export interface LocalEmbeddingModelSpec {
  id: string
  displayName: string
  description: string
  dimensions: number
  maxTokens: number
  quantization: string
  estimatedSizeBytes: number
}

// Catalog of local models selectable in Admin Settings.
// Add future models here and in python/processors/local_embedder.py.
export const LOCAL_EMBEDDING_MODELS: LocalEmbeddingModelSpec[] = [
  {
    id: "BAAI/bge-m3",
    displayName: "BAAI/bge-m3",
    description: "Model multilingual (100+ bahasa termasuk Indonesia) dengan konteks hingga 8.192 token.",
    dimensions: 1024,
    maxTokens: 8192,
    quantization: "INT8 ONNX",
    estimatedSizeBytes: 585_540_658,
  },
]

export const EMBEDDING_SETTING_KEYS = {
  provider: "embedding_provider",
  baseUrl: "embedding_base_url",
  apiKey: "embedding_api_key",
  model: "embedding_model",
  localModel: "embedding_local_model",
  dimensions: "embedding_dimensions",
} as const

export const SECRET_SETTING_KEYS = new Set<string>([EMBEDDING_SETTING_KEYS.apiKey, "ai_suggest_api_key"])

export interface EffectiveEmbeddingConfig {
  provider: EmbeddingProvider
  model: string
  openAiModel?: string
  localModel: string
  baseUrl: string
  apiKey: string
  hasApiKey: boolean
  apiKeyMasked: string
  apiKeySource: "db" | "env" | "none"
  dimensions: number
  source: "database" | "env"
}

export function getLocalModelSpec(modelId: string): LocalEmbeddingModelSpec | undefined {
  return LOCAL_EMBEDDING_MODELS.find((m) => m.id === modelId)
}

export function parsePositiveInt(raw: string | number | null | undefined): number | null {
  if (typeof raw === "number") {
    return Number.isInteger(raw) && raw > 0 ? raw : null
  }
  if (typeof raw !== "string") return null
  const trimmed = raw.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const n = Number.parseInt(trimmed, 10)
  return Number.isSafeInteger(n) && n > 0 ? n : null
}

/** Normalize an OpenAI-compatible base URL (validates http/https and strips trailing slash). */
export function normalizeOpenAIBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "")
  if (!trimmed) {
    throw new Error("Base URL tidak boleh kosong.")
  }
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new Error("Format Base URL tidak valid.")
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Base URL harus menggunakan protokol http:// atau https://.")
  }
  return trimmed
}

/** Build the `/embeddings` endpoint URL without duplicating a trailing `/embeddings` suffix. */
export function buildEmbeddingsEndpoint(baseUrl: string): string {
  const normalized = normalizeOpenAIBaseUrl(baseUrl)
  if (normalized.endsWith("/embeddings")) {
    return normalized
  }
  return `${normalized}/embeddings`
}

export function isOpenRouterUrl(url: string): boolean {
  try {
    const hostname = new URL(url).hostname.toLowerCase()
    return hostname === "openrouter.ai" || hostname.endsWith(".openrouter.ai")
  } catch {
    return false
  }
}

export function sameNormalizedBaseUrl(a: string, b: string): boolean {
  try {
    return normalizeOpenAIBaseUrl(a) === normalizeOpenAIBaseUrl(b)
  } catch {
    return false
  }
}

export function maskApiKey(key: string | null | undefined): string {
  const trimmed = (key ?? "").trim()
  if (!trimmed) return ""
  if (trimmed.length <= 8) return "••••••••"
  return `${trimmed.slice(0, 5)}••••${trimmed.slice(-4)}`
}

/**
 * Resolve active embedding configuration from persisted `settings` rows,
 * falling back to `.env` only when DB embedding settings have not been saved yet.
 */
export function resolveEffectiveEmbeddingConfig(
  settingsMap: Record<string, string | undefined>,
  env: Record<string, string | undefined> = process.env
): EffectiveEmbeddingConfig {
  const rawProvider = settingsMap[EMBEDDING_SETTING_KEYS.provider]?.trim()
  const baseUrl =
    settingsMap[EMBEDDING_SETTING_KEYS.baseUrl]?.trim() || DEFAULT_OPENAI_BASE_URL
  const dbApiKey = settingsMap[EMBEDDING_SETTING_KEYS.apiKey]?.trim() ?? ""
  const envApiKey = isOpenRouterUrl(baseUrl) ? (env.OPENROUTER_API_KEY?.trim() ?? "") : ""

  const effectiveApiKey = dbApiKey || envApiKey
  const apiKeySource: "db" | "env" | "none" = dbApiKey
    ? "db"
    : envApiKey
      ? "env"
      : "none"

  const localModel =
    settingsMap[EMBEDDING_SETTING_KEYS.localModel]?.trim() ||
    DEFAULT_LOCAL_EMBEDDING_MODEL

  const rawSavedModel = settingsMap[EMBEDDING_SETTING_KEYS.model]?.trim()
  const savedOpenAiModel =
    (rawSavedModel && !getLocalModelSpec(rawSavedModel) ? rawSavedModel : "") ||
    env.OPENROUTER_EMBEDDING_MODEL?.trim() ||
    DEFAULT_OPENAI_EMBEDDING_MODEL

  if (rawProvider === "local") {
    const spec = getLocalModelSpec(localModel)
    const dimensions =
      spec?.dimensions ??
      parsePositiveInt(settingsMap[EMBEDDING_SETTING_KEYS.dimensions]) ??
      1024
    return {
      provider: "local",
      model: localModel,
      openAiModel: savedOpenAiModel,
      localModel,
      baseUrl,
      apiKey: effectiveApiKey,
      hasApiKey: Boolean(effectiveApiKey),
      apiKeyMasked: maskApiKey(effectiveApiKey),
      apiKeySource,
      dimensions,
      source: "database",
    }
  }

  if (rawProvider === "openai_compatible") {
    const model = savedOpenAiModel
    const dimensions =
      parsePositiveInt(settingsMap[EMBEDDING_SETTING_KEYS.dimensions]) ??
      DEFAULT_OPENAI_DIMENSIONS

    return {
      provider: "openai_compatible",
      model,
      openAiModel: model,
      localModel,
      baseUrl,
      apiKey: effectiveApiKey,
      hasApiKey: Boolean(effectiveApiKey),
      apiKeyMasked: maskApiKey(effectiveApiKey),
      apiKeySource,
      dimensions,
      source: "database",
    }
  }

  // Fallback when DB has not been explicitly configured yet.
  const envModel = env.OPENROUTER_EMBEDDING_MODEL?.trim() || DEFAULT_OPENAI_EMBEDDING_MODEL
  const dimensions =
    parsePositiveInt(settingsMap[EMBEDDING_SETTING_KEYS.dimensions]) ??
    DEFAULT_OPENAI_DIMENSIONS

  return {
    provider: "openai_compatible",
    model: envModel,
    openAiModel: envModel,
    localModel,
    baseUrl: DEFAULT_OPENAI_BASE_URL,
    apiKey: effectiveApiKey,
    hasApiKey: Boolean(effectiveApiKey),
    apiKeyMasked: maskApiKey(effectiveApiKey),
    apiKeySource,
    dimensions,
    source: "env",
  }
}

/**
 * Resolve the API key to use when testing or saving an OpenAI-compatible configuration.
 * Never reuses a stored key across different base URLs or leaks `.env`'s OpenRouter key to non-OpenRouter hosts.
 */
export function resolveOpenAIApiKeyForInput(opts: {
  baseUrl: string
  incomingApiKey?: string
  clearApiKey?: boolean
  currentConfig: Pick<EffectiveEmbeddingConfig, "baseUrl" | "apiKey">
  env?: Record<string, string | undefined>
}): string {
  const env = opts.env ?? process.env
  const incoming = (opts.incomingApiKey ?? "").trim()
  if (opts.clearApiKey) {
    return isOpenRouterUrl(opts.baseUrl) ? (env.OPENROUTER_API_KEY?.trim() ?? "") : ""
  }
  if (incoming) {
    return incoming
  }
  if (sameNormalizedBaseUrl(opts.baseUrl, opts.currentConfig.baseUrl)) {
    return opts.currentConfig.apiKey
  }
  return isOpenRouterUrl(opts.baseUrl) ? (env.OPENROUTER_API_KEY?.trim() ?? "") : ""
}

/** Strip raw `apiKey` before returning embedding configuration in HTTP responses. */
export function toPublicEmbeddingConfig(config: EffectiveEmbeddingConfig) {
  const { apiKey: _secret, ...publicConfig } = config
  return publicConfig
}

export interface DocumentEmbeddingState {
  hasEmbedding: boolean
  embeddingSkipped: boolean
  embeddingModel: string | null
  embeddingDim: number | null
}

/**
 * Determine whether an active document requires (re-)embedding to match
 * the active embedding model and vector dimension.
 */
export function needsDocumentReembed(
  doc: DocumentEmbeddingState,
  activeModel: string,
  activeDim: number
): boolean {
  if (!doc.hasEmbedding || doc.embeddingSkipped) {
    return true
  }
  if (doc.embeddingDim !== activeDim) {
    return true
  }
  if (doc.embeddingModel !== null && doc.embeddingModel !== activeModel) {
    return true
  }
  // Legacy rows created before `embedding_model` tracking have `embeddingModel: null` and dim 2048.
  if (doc.embeddingModel === null && activeModel !== DEFAULT_OPENAI_EMBEDDING_MODEL) {
    return true
  }
  return false
}

/** Remove secret keys from `/api/settings` GET responses. */
export function sanitizeSettingsRecord(
  rows: { key: string; value: string }[],
  role: string
): Record<string, string> {
  const result: Record<string, string> = {}
  for (const { key, value } of rows) {
    if (SECRET_SETTING_KEYS.has(key)) {
      if (role === "admin" && value.trim()) {
        result[`${key}_masked`] = maskApiKey(value)
        result[`${key}_set`] = "true"
      }
      continue
    }
    result[key] = value
  }
  return result
}

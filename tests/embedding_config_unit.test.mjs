import assert from "node:assert/strict"
import {
  buildEmbeddingsEndpoint,
  DEFAULT_LOCAL_EMBEDDING_MODEL,
  DEFAULT_OPENAI_BASE_URL,
  DEFAULT_OPENAI_EMBEDDING_MODEL,
  isOpenRouterUrl,
  LOCAL_EMBEDDING_MODELS,
  maskApiKey,
  needsDocumentReembed,
  normalizeOpenAIBaseUrl,
  resolveEffectiveEmbeddingConfig,
  resolveOpenAIApiKeyForInput,
  sameNormalizedBaseUrl,
  sanitizeSettingsRecord,
  toPublicEmbeddingConfig,
} from "../lib/embedding-config.ts"

function testCatalogAndUrls() {
  assert.equal(LOCAL_EMBEDDING_MODELS.length, 1)
  assert.equal(LOCAL_EMBEDDING_MODELS[0].id, "BAAI/bge-m3")
  assert.equal(LOCAL_EMBEDDING_MODELS[0].dimensions, 1024)

  assert.equal(normalizeOpenAIBaseUrl("https://openrouter.ai/api/v1/"), "https://openrouter.ai/api/v1")
  assert.equal(buildEmbeddingsEndpoint("https://openrouter.ai/api/v1/"), "https://openrouter.ai/api/v1/embeddings")
  assert.equal(
    buildEmbeddingsEndpoint("https://openrouter.ai/api/v1/embeddings"),
    "https://openrouter.ai/api/v1/embeddings"
  )
  assert.throws(() => normalizeOpenAIBaseUrl(""), /kosong/)
  assert.throws(() => normalizeOpenAIBaseUrl("ftp://example.com"), /http:\/\/ atau https:\/\//)
  assert.throws(() => normalizeOpenAIBaseUrl("not-a-url"), /tidak valid/)

  assert.equal(isOpenRouterUrl("https://openrouter.ai/api/v1"), true)
  assert.equal(isOpenRouterUrl("http://localhost:11434/v1"), false)
}

function testMaskAndSanitize() {
  assert.equal(maskApiKey(""), "")
  assert.equal(maskApiKey("short"), "••••••••")
  assert.equal(maskApiKey("sk-or-v1-1234567890abcd"), "sk-or••••abcd")

  const rows = [
    { key: "semantic_search_enabled", value: "true" },
    { key: "embedding_provider", value: "openai_compatible" },
    { key: "embedding_api_key", value: "sk-or-v1-supersecret-9876" },
  ]

  const forStaff = sanitizeSettingsRecord(rows, "asn")
  assert.equal(forStaff.semantic_search_enabled, "true")
  assert.equal(forStaff.embedding_provider, "openai_compatible")
  assert.equal(forStaff.embedding_api_key, undefined)
  assert.equal(forStaff.embedding_api_key_masked, undefined)

  const forAdmin = sanitizeSettingsRecord(rows, "admin")
  assert.equal(forAdmin.embedding_api_key, undefined)
  assert.equal(forAdmin.embedding_api_key_set, "true")
  assert.equal(forAdmin.embedding_api_key_masked, "sk-or••••9876")
}

function testResolveConfig() {
  // 1. Fresh install falls back to .env
  const envFallback = resolveEffectiveEmbeddingConfig(
    {},
    {
      OPENROUTER_API_KEY: "sk-or-env-11112222",
      OPENROUTER_EMBEDDING_MODEL: "nvidia/nemotron-3-embed-1b:free",
    }
  )
  assert.equal(envFallback.provider, "openai_compatible")
  assert.equal(envFallback.source, "env")
  assert.equal(envFallback.baseUrl, DEFAULT_OPENAI_BASE_URL)
  assert.equal(envFallback.model, DEFAULT_OPENAI_EMBEDDING_MODEL)
  assert.equal(envFallback.apiKey, "sk-or-env-11112222")
  assert.equal(envFallback.apiKeySource, "env")
  assert.equal(envFallback.dimensions, 2048)

  // 2. DB OpenAI-compatible overrides .env model & key
  const dbOpenAI = resolveEffectiveEmbeddingConfig(
    {
      embedding_provider: "openai_compatible",
      embedding_base_url: "https://api.openai.com/v1",
      embedding_model: "text-embedding-3-small",
      embedding_api_key: "sk-proj-db-key-9999",
      embedding_dimensions: "1536",
    },
    {
      OPENROUTER_API_KEY: "sk-or-env-11112222",
      OPENROUTER_EMBEDDING_MODEL: "nvidia/nemotron-3-embed-1b:free",
    }
  )
  assert.equal(dbOpenAI.provider, "openai_compatible")
  assert.equal(dbOpenAI.source, "database")
  assert.equal(dbOpenAI.baseUrl, "https://api.openai.com/v1")
  assert.equal(dbOpenAI.model, "text-embedding-3-small")
  assert.equal(dbOpenAI.apiKey, "sk-proj-db-key-9999")
  assert.equal(dbOpenAI.apiKeySource, "db")
  assert.equal(dbOpenAI.dimensions, 1536)

  // 3. DB Local overrides .env completely and locks dimensions to 1024 for BAAI/bge-m3
  const dbLocal = resolveEffectiveEmbeddingConfig(
    {
      embedding_provider: "local",
      embedding_local_model: DEFAULT_LOCAL_EMBEDDING_MODEL,
      embedding_model: "text-embedding-3-small",
      embedding_dimensions: "1536",
    },
    {
      OPENROUTER_API_KEY: "sk-or-env-11112222",
      OPENROUTER_EMBEDDING_MODEL: "nvidia/nemotron-3-embed-1b:free",
    }
  )
  assert.equal(dbLocal.provider, "local")
  assert.equal(dbLocal.source, "database")
  assert.equal(dbLocal.model, "BAAI/bge-m3")
  assert.equal(dbLocal.openAiModel, "text-embedding-3-small")
  assert.equal(dbLocal.dimensions, 1024)

  // 4. Non-OpenRouter endpoint MUST NOT inherit env.OPENROUTER_API_KEY
  const customNoKey = resolveEffectiveEmbeddingConfig(
    {
      embedding_provider: "openai_compatible",
      embedding_base_url: "http://localhost:11434/v1",
      embedding_model: "nomic-embed-text",
      embedding_dimensions: "768",
      embedding_api_key: "",
    },
    {
      OPENROUTER_API_KEY: "sk-or-env-secret-must-not-leak",
    }
  )
  assert.equal(customNoKey.apiKey, "")
  assert.equal(customNoKey.hasApiKey, false)
  assert.equal(customNoKey.apiKeySource, "none")

  // 5. Public config strips secret apiKey, and resolveOpenAIApiKeyForInput isolates keys across hosts
  const pub = toPublicEmbeddingConfig(dbOpenAI)
  assert.equal("apiKey" in pub, false)
  assert.equal(pub.hasApiKey, true)
  assert.equal(sameNormalizedBaseUrl("https://api.openai.com/v1/", "https://api.openai.com/v1"), true)

  assert.equal(
    resolveOpenAIApiKeyForInput({
      baseUrl: "http://localhost:11434/v1",
      incomingApiKey: "",
      currentConfig: dbOpenAI,
      env: { OPENROUTER_API_KEY: "sk-or-env-secret" },
    }),
    "",
    "Changing base URL without entering a key must not reuse previous host DB key or .env OpenRouter key"
  )
  assert.equal(
    resolveOpenAIApiKeyForInput({
      baseUrl: "https://api.openai.com/v1/",
      incomingApiKey: "",
      currentConfig: dbOpenAI,
      env: {},
    }),
    "sk-proj-db-key-9999",
    "Same normalized base URL reuses stored DB key when apiKey omitted"
  )
  assert.equal(
    resolveOpenAIApiKeyForInput({
      baseUrl: "https://api.openai.com/v1",
      clearApiKey: true,
      currentConfig: dbOpenAI,
      env: { OPENROUTER_API_KEY: "sk-or-env-secret" },
    }),
    "",
    "Clearing key on non-OpenRouter URL yields empty key even if OPENROUTER_API_KEY is in .env"
  )
  assert.equal(
    resolveOpenAIApiKeyForInput({
      baseUrl: "https://openrouter.ai/api/v1",
      clearApiKey: true,
      currentConfig: dbOpenAI,
      env: { OPENROUTER_API_KEY: "sk-or-env-secret" },
    }),
    "sk-or-env-secret",
    "Clearing DB key on OpenRouter falls back to .env OPENROUTER_API_KEY"
  )
}

function testNeedsDocumentReembed() {
  // Missing or skipped always needs embed
  assert.equal(
    needsDocumentReembed(
      { hasEmbedding: false, embeddingSkipped: false, embeddingModel: null, embeddingDim: null },
      "BAAI/bge-m3",
      1024
    ),
    true
  )
  assert.equal(
    needsDocumentReembed(
      { hasEmbedding: true, embeddingSkipped: true, embeddingModel: "BAAI/bge-m3", embeddingDim: 1024 },
      "BAAI/bge-m3",
      1024
    ),
    true
  )

  // Legacy 2048-dim row (embeddingModel: null) matches default Nemotron, needs re-embed for BAAI/bge-m3
  assert.equal(
    needsDocumentReembed(
      { hasEmbedding: true, embeddingSkipped: false, embeddingModel: null, embeddingDim: 2048 },
      DEFAULT_OPENAI_EMBEDDING_MODEL,
      2048
    ),
    false
  )
  assert.equal(
    needsDocumentReembed(
      { hasEmbedding: true, embeddingSkipped: false, embeddingModel: null, embeddingDim: 2048 },
      "BAAI/bge-m3",
      1024
    ),
    true
  )

  // Same dim (1024) but different model still requires re-embed
  assert.equal(
    needsDocumentReembed(
      { hasEmbedding: true, embeddingSkipped: false, embeddingModel: "BAAI/bge-m3", embeddingDim: 1024 },
      "other/1024-model",
      1024
    ),
    true
  )

  // Exact match
  assert.equal(
    needsDocumentReembed(
      { hasEmbedding: true, embeddingSkipped: false, embeddingModel: "BAAI/bge-m3", embeddingDim: 1024 },
      "BAAI/bge-m3",
      1024
    ),
    false
  )
}

testCatalogAndUrls()
testMaskAndSanitize()
testResolveConfig()
testNeedsDocumentReembed()
console.log("PASS: embedding-config unit tests passed")

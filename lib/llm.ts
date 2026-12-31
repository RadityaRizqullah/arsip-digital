// ---------------------------------------------------------------------------
// LLM client for AI Suggest — any OpenAI-compatible provider.
//
// Configured by an Admin in Settings (`ai_suggest_*` rows in `settings`).
// Until that is saved, these environment variables apply:
//   AI_API_KEY          — API key (legacy alias: OPENROUTER_API_KEY)
//   AI_API_BASE_URL     — Default: https://openrouter.ai/api/v1
//   AI_LLM_MODEL        — Default: nvidia/nemotron-3-ultra-550b-a55b:free
//                         (legacy alias: OPENROUTER_LLM_MODEL)
//   AI_SITE_URL         — HTTP-Referer sent to OpenRouter
//                         Default: NEXT_PUBLIC_SITE_URL or http://localhost:3000
// ---------------------------------------------------------------------------

import prisma from "@/lib/db"
import { DEFAULT_OPENAI_BASE_URL, isOpenRouterUrl, sameNormalizedBaseUrl } from "@/lib/embedding-config"

export const AI_SUGGEST_SETTING_KEYS = {
  baseUrl: "ai_suggest_base_url",
  apiKey: "ai_suggest_api_key",
  model: "ai_suggest_model",
} as const

export interface LlmConfig {
  baseUrl: string
  apiKey: string
  model: string
}

/** Saved settings win over `.env`; the `.env` key is only ever sent to the `.env` provider. */
export function resolveLlmConfig(
  settings: Record<string, string | undefined>,
  env: Record<string, string | undefined> = process.env
): LlmConfig {
  const envBaseUrl = (env.AI_API_BASE_URL || DEFAULT_OPENAI_BASE_URL).replace(/\/+$/, "")
  const baseUrl = settings[AI_SUGGEST_SETTING_KEYS.baseUrl] || envBaseUrl
  const envApiKey = sameNormalizedBaseUrl(baseUrl, envBaseUrl)
    ? (env.AI_API_KEY ?? env.OPENROUTER_API_KEY ?? "")
    : ""

  return {
    baseUrl,
    apiKey: settings[AI_SUGGEST_SETTING_KEYS.apiKey] || envApiKey,
    model:
      settings[AI_SUGGEST_SETTING_KEYS.model] ||
      env.AI_LLM_MODEL ||
      env.OPENROUTER_LLM_MODEL ||
      "nvidia/nemotron-3-ultra-550b-a55b:free",
  }
}

export async function getLlmSettings(): Promise<Record<string, string>> {
  const rows = await prisma.setting.findMany({
    where: { key: { in: Object.values(AI_SUGGEST_SETTING_KEYS) } },
  })
  return Object.fromEntries(rows.map((r) => [r.key, r.value]))
}

export function parseLLMResponse(rawText: string): string {
  const trimmed = rawText.trim()
  if (!trimmed) {
    throw new Error("LLM returned an empty response")
  }

  // 1. Standard non-streaming JSON
  if (trimmed.startsWith("{")) {
    try {
      const data = JSON.parse(trimmed)

      // OpenRouter can return 200 OK with an `error` body (mid-stream provider failure).
      if (data.error) {
        const errMsg = data.error?.message ?? JSON.stringify(data.error)
        const code: number | undefined = data.error?.code
        if (code === 429) throw new Error(`LLM API: rate limited (429) — ${errMsg}`)
        if (code === 402) throw new Error(`LLM API: insufficient credits (402) — ${errMsg}`)
        if (code === 403) throw new Error(`LLM API: access denied (403) — ${errMsg}`)
        throw new Error(`LLM API provider error: ${errMsg}`)
      }

      const choice = data.choices?.[0]
      if (choice) {
        // Mid-stream error embedded in a choice (finish_reason: "error").
        if (choice.finish_reason === "error" && choice.error) {
          const errMsg = choice.error?.message ?? JSON.stringify(choice.error)
          throw new Error(`LLM API provider error: ${errMsg}`)
        }
        const content =
          choice.message?.content ??
          choice.message?.reasoning ??
          choice.text ??
          ""
        if (content) return content
      }
    } catch (e) {
      // Re-throw structured errors from the block above; fall through only on parse failures.
      if (e instanceof Error && e.message.startsWith("LLM API")) throw e
      // Fall through to SSE parser if JSON parsing failed
    }
  }

  // 2. Server-Sent Events (SSE) stream (data: {...})
  let contentAccumulator = ""
  let reasoningAccumulator = ""
  let isSSE = false

  const lines = trimmed.split(/\r?\n/)
  for (const line of lines) {
    const trimmedLine = line.trim()
    if (!trimmedLine.startsWith("data:")) continue

    isSSE = true
    const dataStr = trimmedLine.slice(5).trim()
    if (!dataStr || dataStr === "[DONE]") continue

    try {
      const chunk = JSON.parse(dataStr)

      // Mid-stream error event (top-level error field or finish_reason: "error").
      if (chunk.error) {
        const errMsg = chunk.error?.message ?? JSON.stringify(chunk.error)
        const code: number | undefined = chunk.error?.code
        if (code === 429) throw new Error(`LLM API: rate limited (429) — ${errMsg}`)
        if (code === 402) throw new Error(`LLM API: insufficient credits (402) — ${errMsg}`)
        throw new Error(`LLM API provider error: ${errMsg}`)
      }

      const choice = chunk.choices?.[0]
      if (!choice) continue

      if (choice.finish_reason === "error" && choice.error) {
        throw new Error(`LLM API provider error: ${choice.error?.message ?? JSON.stringify(choice.error)}`)
      }

      const delta = choice.delta ?? choice.message
      if (delta) {
        if (typeof delta.content === "string") {
          contentAccumulator += delta.content
        }
        if (typeof delta.reasoning === "string") {
          reasoningAccumulator += delta.reasoning
        }
      } else if (typeof choice.text === "string") {
        contentAccumulator += choice.text
      }
    } catch (e) {
      if (e instanceof Error && e.message.startsWith("LLM API")) throw e
      // Ignore keep-alive comments or unparseable chunks
    }
  }

  if (isSSE) {
    const finalContent = contentAccumulator || reasoningAccumulator
    if (finalContent) return finalContent
  }

  // 3. Fallback: JSON embedded in text
  const match = trimmed.match(/\{[\s\S]*"choices"[\s\S]*\}/)
  if (match) {
    try {
      const data = JSON.parse(match[0])
      const msg = data.choices?.[0]?.message
      const content = msg?.content ?? msg?.reasoning
      if (content) return content
    } catch {}
  }

  throw new Error("Invalid LLM response structure: unable to extract text content")
}

/** Sleep for `ms` milliseconds. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Human-readable error for common LLM API failures. */
function friendlyLlmError(status: number, body: string): string {
  const isHtml = body.trimStart().startsWith("<")
  let orMessage: string | null = null
  if (!isHtml) {
    try {
      const parsed = JSON.parse(body)
      orMessage = parsed?.error?.message ?? null
    } catch {
      // ignore
    }
  }

  switch (status) {
    case 401:
      return `LLM API: API key rejected (401) — an Admin must check the AI Suggest API key in Settings. ${orMessage ?? ""}`
    case 402:
      return `LLM API: insufficient credits (402) — top up the provider account. ${orMessage ?? ""}`
    case 403:
      return `LLM API: access denied (403) — budget or guardrail limit exceeded. ${orMessage ?? ""}`
    case 429:
      return `LLM API: rate limited (429) — too many requests. Request will be retried.`
    case 503:
      return `LLM API: service unavailable (503). Request will be retried.`
    default:
      return isHtml
        ? `LLM API: unexpected HTML response (HTTP ${status}) — likely a rate-limit or CDN error page.`
        : `LLM API error ${status}: ${orMessage ?? body.slice(0, 300)}`
  }
}

export async function callLLM(
  systemPrompt: string,
  userPrompt: string,
  config?: LlmConfig
): Promise<string> {
  const { apiKey, baseUrl, model } = config ?? resolveLlmConfig(await getLlmSettings())
  const isOpenRouter = isOpenRouterUrl(baseUrl)
  if (isOpenRouter && !apiKey) {
    throw new Error("LLM API: no API key configured — an Admin must set the AI Suggest API key in Settings.")
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" }
  // Local servers such as Ollama need no key.
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`
  if (isOpenRouter) {
    headers["HTTP-Referer"] =
      process.env.AI_SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
  }

  const MAX_ATTEMPTS = 3
  const RETRYABLE = new Set([429, 503])

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    // ponytail: stream=false sent in request, but parseLLMResponse decodes SSE if model streams anyway.
    // Upgrade path: switch to ReadableStream reader if real-time UI streaming is required.
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        stream: false,
        // Other providers reject some of these with HTTP 400 (include_reasoning is
        // OpenRouter-only; OpenAI reasoning models refuse max_tokens and temperature).
        ...(isOpenRouter && {
          temperature: 0.2,
          // Generous budget so reasoning models still emit content after thinking.
          max_tokens: 4096,
          include_reasoning: false,
        }),
      }),
      signal: AbortSignal.timeout(120_000),
    }).catch((err) => {
      // Node only says "fetch failed"; the reason is in the cause.
      throw new Error(`LLM API: cannot reach the provider (${err.cause?.code || err.cause?.message || err.message})`)
    })

    // Always read body as text so we can handle HTML error pages.
    const rawText = await response.text()

    if (!response.ok) {
      const msg = friendlyLlmError(response.status, rawText)
      if (RETRYABLE.has(response.status) && attempt < MAX_ATTEMPTS) {
        const retryAfterSec = Number(response.headers.get("Retry-After"))
        const waitMs = Number.isFinite(retryAfterSec) && retryAfterSec > 0
          ? retryAfterSec * 1000
          : 1000 * 2 ** (attempt - 1)
        await sleep(waitMs)
        continue
      }
      throw new Error(msg)
    }

    // Guard against HTML "error pages" with a 200 status (CDN interceptors).
    if (rawText.trimStart().startsWith("<")) {
      throw new Error(
        `LLM API: received HTML instead of JSON (HTTP ${response.status}) — ` +
        "likely a CDN rate-limit or maintenance page."
      )
    }

    return parseLLMResponse(rawText)
  }

  throw new Error(`LLM API: failed after ${MAX_ATTEMPTS} attempts`)
}

// Category and Lokasi Simpan are intentionally excluded from AI suggestions:
// - Category must be selected from /admin/categories by the user.
// - Lokasi Simpan is an internal field filled by staff.
// All other fields may return null when the information cannot be confidently
// extracted — the AI must NOT invent values.
export async function suggestDocumentMetadata(ocrText: string, config?: LlmConfig): Promise<{
  title: string | null
  documentNumber: string | null
  year: string | null
  date: string | null
  applicantName: string | null
  applicantNik: string | null
  description: string | null
  tags: string | null
}> {
  const systemPrompt = `Kamu adalah asisten pengarsipan digital kelurahan yang ahli mengekstrak metadata dari teks OCR surat resmi pemerintahan Indonesia.
Tugasmu adalah menganalisis teks OCR dan mengisi metadata dokumen secara akurat.
Selalu balas HANYA dengan JSON valid, tanpa teks tambahan apapun di luar JSON.
Format tanggal dalam bahasa Indonesia.
PENTING: Jika informasi tidak ditemukan atau tidak dapat diekstrak dengan yakin, gunakan null — JANGAN mengarang atau mengisi nilai yang tidak ada dalam teks.`

  const userPrompt = `Analisis teks OCR berikut dan ekstrak metadata dokumen arsip:

TEKS OCR:
${ocrText}

Balas HANYA dengan JSON berikut (tanpa markdown, tanpa penjelasan):
{
  "title": "judul lengkap dokumen, atau null jika tidak ditemukan",
  "documentNumber": "nomor surat/dokumen, atau null jika tidak ada",
  "year": "tahun 4 digit, atau null jika tidak ditemukan",
  "date": "tanggal surat dalam bahasa Indonesia, atau null jika tidak ditemukan",
  "applicantName": "nama pemohon/yang bersangkutan, atau null jika tidak ada",
  "applicantNik": "nomor NIK 16 digit, atau null jika tidak ada",
  "description": "ringkasan keperluan/isi surat dalam 1-2 kalimat, atau null jika tidak jelas",
  "tags": "tag relevan dipisah koma maksimal 5 tag, atau null jika tidak ada"
}`

  // Local reasoning models put their thinking, which may contain braces, inside the content.
  const raw = (await callLLM(systemPrompt, userPrompt, config)).replace(/<think>[\s\S]*?<\/think>/g, "")

  const jsonMatch = raw.match(/\{[\s\S]*\}/)
  if (!jsonMatch) {
    throw new Error("LLM did not return valid JSON metadata")
  }

  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(jsonMatch[0])
  } catch {
    // Strip trailing commas before closing braces/brackets if emitted
    const sanitized = jsonMatch[0].replace(/,\s*([}\]])/g, "$1")
    parsed = JSON.parse(sanitized)
  }

  // Normalise: empty strings are treated as null (AI sometimes returns "" instead of null)
  const nullify = (v: unknown): string | null =>
    typeof v === "string" && v.trim() !== "" ? v.trim() : null

  return {
    title: nullify(parsed.title),
    documentNumber: nullify(parsed.documentNumber),
    year: nullify(parsed.year),
    date: nullify(parsed.date),
    applicantName: nullify(parsed.applicantName),
    applicantNik: nullify(parsed.applicantNik),
    description: nullify(parsed.description),
    tags: nullify(parsed.tags),
  }
}

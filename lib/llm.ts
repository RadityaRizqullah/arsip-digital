// ---------------------------------------------------------------------------
// LLM client — configurable via environment variables.
//
// Required:
//   AI_API_KEY          — API key for the LLM provider
//
// Optional (each has a sensible default):
//   AI_API_BASE_URL     — Base URL for the OpenAI-compatible API
//                         Default: https://openrouter.ai/api/v1
//   AI_LLM_MODEL        — Chat model ID
//                         Default: nvidia/nemotron-3-ultra-550b-a55b:free
//   AI_SITE_URL         — HTTP-Referer header value (cosmetic, not required)
//                         Default: NEXT_PUBLIC_SITE_URL or http://localhost:3000
//
// Legacy aliases (kept for backwards compatibility — prefer the AI_* names):
//   OPENROUTER_API_KEY, OPENROUTER_LLM_MODEL
// ---------------------------------------------------------------------------

function getConfig() {
  const apiKey =
    process.env.AI_API_KEY ??
    process.env.OPENROUTER_API_KEY

  if (!apiKey) {
    throw new Error(
      "AI_API_KEY (or legacy OPENROUTER_API_KEY) environment variable is not set"
    )
  }

  const baseUrl =
    (process.env.AI_API_BASE_URL ?? "https://openrouter.ai/api/v1").replace(/\/$/, "")

  const model =
    process.env.AI_LLM_MODEL ??
    process.env.OPENROUTER_LLM_MODEL ??
    "nvidia/nemotron-3-ultra-550b-a55b:free"

  const siteUrl =
    process.env.AI_SITE_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    "http://localhost:3000"

  return { apiKey, baseUrl, model, siteUrl }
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
      const choice = data.choices?.[0]
      if (choice) {
        const content =
          choice.message?.content ??
          choice.message?.reasoning ??
          choice.text ??
          ""
        if (content) return content
      }
    } catch {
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
      const choice = chunk.choices?.[0]
      if (!choice) continue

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
    } catch {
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

export async function callLLM(
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const { apiKey, baseUrl, model, siteUrl } = getConfig()

  // ponytail: stream=false sent in request, but parseLLMResponse decodes SSE if model streams anyway.
  // Upgrade path: switch to ReadableStream reader if real-time UI streaming is required.
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": siteUrl,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.2,
      // Generous budget so reasoning models still emit content after thinking.
      max_tokens: 4096,
      stream: false,
      // Suppress reasoning tokens in the response (OpenRouter-specific hint).
      include_reasoning: false,
    }),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`LLM API error ${response.status}: ${error}`)
  }

  const rawText = await response.text()
  return parseLLMResponse(rawText)
}

// Category and Lokasi Simpan are intentionally excluded from AI suggestions:
// - Category must be selected from /admin/categories by the user.
// - Lokasi Simpan is an internal field filled by staff.
// All other fields may return null when the information cannot be confidently
// extracted — the AI must NOT invent values.
export async function suggestDocumentMetadata(ocrText: string): Promise<{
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

  const raw = await callLLM(systemPrompt, userPrompt)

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

// Embeddings are generated exclusively via OpenRouter.
// Uses OPENROUTER_API_KEY and OPENROUTER_EMBEDDING_MODEL env vars.

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/embeddings"

export const EMBEDDING_DIMENSIONS = 2048

// Map OpenRouter error codes to human-readable messages.
function friendlyEmbeddingError(status: number, body: string): string {
  // Some CDN/proxy rate-limit pages return HTML instead of JSON.
  const isHtml = body.trimStart().startsWith("<")

  // Try to extract OpenRouter JSON error message.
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
    case 402:
      return `OpenRouter embedding: insufficient credits (402). Add credits at https://openrouter.ai/credits. ${orMessage ?? ""}`
    case 403:
      return `OpenRouter embedding: access denied (403) — budget or guardrail limit exceeded. ${orMessage ?? ""}`
    case 429:
      return `OpenRouter embedding: rate limited (429). Request will be retried with backoff.`
    case 503:
      return `OpenRouter embedding: service unavailable (503). Request will be retried.`
    default:
      return isHtml
        ? `OpenRouter embedding: unexpected HTML response (HTTP ${status}) — likely a rate-limit or CDN error page.`
        : `OpenRouter embedding: HTTP ${status}: ${orMessage ?? body.slice(0, 200)}`
  }
}

/** Sleep for `ms` milliseconds (server-side only — uses a Promise timer). */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function generateEmbedding(text: string): Promise<number[]> {
  const apiKey = process.env.OPENROUTER_API_KEY
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY environment variable is not set")
  }

  const model =
    process.env.OPENROUTER_EMBEDDING_MODEL ?? "nvidia/nemotron-3-embed-1b:free"

  const MAX_ATTEMPTS = 3
  // Statuses worth retrying (with Retry-After if present).
  const RETRYABLE = new Set([429, 503])

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer":
          process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
      },
      body: JSON.stringify({ model, input: text }),
    })

    // Always read the body as text first so we can inspect it even if it's HTML.
    const rawBody = await response.text()

    if (!response.ok) {
      const msg = friendlyEmbeddingError(response.status, rawBody)

      if (RETRYABLE.has(response.status) && attempt < MAX_ATTEMPTS) {
        // Honour Retry-After if the server sent one; otherwise exponential backoff.
        const retryAfterSec = Number(response.headers.get("Retry-After"))
        const waitMs = Number.isFinite(retryAfterSec) && retryAfterSec > 0
          ? retryAfterSec * 1000
          : 1000 * 2 ** (attempt - 1)   // 1 s, 2 s, …
        await sleep(waitMs)
        continue
      }

      throw new Error(msg)
    }

    // Guard against HTML "error pages" that come through as 200 (CDN interceptors).
    if (rawBody.trimStart().startsWith("<")) {
      throw new Error(
        `OpenRouter embedding: received HTML instead of JSON (HTTP ${response.status}) — ` +
        "likely a CDN rate-limit or maintenance page. Check https://openrouter.ai/status."
      )
    }

    let data: { data?: { embedding?: number[] }[] }
    try {
      data = JSON.parse(rawBody)
    } catch {
      throw new Error(
        `OpenRouter embedding: could not parse response as JSON. ` +
        `First 200 chars: ${rawBody.slice(0, 200)}`
      )
    }

    if (!data.data?.[0]?.embedding) {
      // OpenRouter can return a 200 with an `error` body on mid-stream failures.
      const orError = (data as { error?: { message?: string } }).error
      if (orError) {
        throw new Error(
          `OpenRouter embedding: provider error: ${orError.message ?? JSON.stringify(orError)}`
        )
      }
      throw new Error("OpenRouter embedding: invalid response structure — missing data[0].embedding")
    }

    return data.data[0].embedding as number[]
  }

  // Should not reach here, but satisfies TypeScript.
  throw new Error(`OpenRouter embedding: failed after ${MAX_ATTEMPTS} attempts`)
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

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/embeddings"

export const EMBEDDING_DIMENSIONS = 2048

export async function generateEmbedding(text: string): Promise<number[]> {
  const apiKey = process.env.OPENROUTER_API_KEY
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY environment variable is not set")
  }

  const model =
    process.env.OPENROUTER_EMBEDDING_MODEL ?? "nvidia/nemotron-3-embed-1b:free"

  const response = await fetch(OPENROUTER_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
    },
    body: JSON.stringify({
      model,
      input: text,
    }),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(
      `OpenRouter embedding API error ${response.status}: ${error}`
    )
  }

  const data = await response.json()

  if (!data.data || !data.data[0] || !data.data[0].embedding) {
    throw new Error("Invalid embedding response structure from OpenRouter")
  }

  return data.data[0].embedding as number[]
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

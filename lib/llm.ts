const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions"

export async function callLLM(
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY environment variable is not set")
  }

  const model =
    process.env.OPENROUTER_LLM_MODEL ??
    "nvidia/nemotron-3-ultra-550b-a55b:free"

  const response = await fetch(OPENROUTER_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.2,
      // Increased from 1024 to give reasoning models enough budget to also
      // emit actual content after their internal thinking tokens.
      max_tokens: 4096,
      // Ask the provider not to surface reasoning/thinking tokens in the
      // response — they eat into max_tokens and can leave content empty.
      include_reasoning: false,
    }),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`OpenRouter LLM API error ${response.status}: ${error}`)
  }

  const data = await response.json()

  if (!data.choices || !data.choices[0] || !data.choices[0].message) {
    throw new Error("Invalid LLM response structure from OpenRouter")
  }

  const message = data.choices[0].message

  // Reasoning models (e.g. nemotron-ultra) sometimes return content = null
  // when they exhaust the token budget on thinking. Fall back to the
  // reasoning field so we can still extract the JSON they computed.
  const content: string =
    message.content ??
    message.reasoning ??
    ""

  if (!content) {
    throw new Error("LLM returned an empty response — token budget may be too low")
  }

  return content
}

// Category is intentionally excluded from AI suggestions.
// It must be selected manually from the categories configured in /admin/categories.
export async function suggestDocumentMetadata(ocrText: string): Promise<{
  title: string
  documentNumber: string
  year: string
  date: string
  applicantName: string
  applicantNik: string
  rtRw: string
  description: string
  storageLocation: string
  tags: string
}> {
  const systemPrompt = `Kamu adalah asisten pengarsipan digital kelurahan yang ahli mengekstrak metadata dari teks OCR surat resmi pemerintahan Indonesia.
Tugasmu adalah menganalisis teks OCR dan mengisi metadata dokumen secara akurat.
Selalu balas HANYA dengan JSON valid, tanpa teks tambahan apapun di luar JSON.
Format tanggal dalam bahasa Indonesia. Jika informasi tidak ditemukan, gunakan string kosong "".`

  const userPrompt = `Analisis teks OCR berikut dan ekstrak metadata dokumen arsip:

TEKS OCR:
${ocrText}

Balas HANYA dengan JSON berikut (tanpa markdown, tanpa penjelasan):
{
  "title": "judul lengkap dokumen",
  "documentNumber": "nomor surat/dokumen",
  "year": "tahun 4 digit",
  "date": "tanggal surat dalam bahasa Indonesia",
  "applicantName": "nama pemohon/yang bersangkutan",
  "applicantNik": "nomor NIK 16 digit jika ada",
  "rtRw": "RT dan RW jika tersebut, format: RT XX / RW XX",
  "description": "ringkasan keperluan/isi surat dalam 1-2 kalimat",
  "storageLocation": "Rak Digital / [tahun] / [nomor singkat]",
  "tags": "tag relevan dipisah koma, maksimal 5 tag"
}`

  const raw = await callLLM(systemPrompt, userPrompt)

  const jsonMatch = raw.match(/\{[\s\S]*\}/)
  if (!jsonMatch) {
    throw new Error("LLM did not return valid JSON metadata")
  }

  const parsed = JSON.parse(jsonMatch[0])

  return {
    title: parsed.title ?? "",
    documentNumber: parsed.documentNumber ?? "",
    year: parsed.year ?? new Date().getFullYear().toString(),
    date: parsed.date ?? "",
    applicantName: parsed.applicantName ?? "",
    applicantNik: parsed.applicantNik ?? "",
    rtRw: parsed.rtRw ?? "",
    description: parsed.description ?? "",
    storageLocation: parsed.storageLocation ?? "",
    tags: parsed.tags ?? "",
  }
}

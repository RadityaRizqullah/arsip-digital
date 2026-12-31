import fs from "fs"
import path from "path"

/** The Python OCR process could not be reached or answered with an HTTP error. */
export class OcrUnavailableError extends Error {}

export function ocrServiceUrl(): string {
  return (process.env.OCR_SERVICE_URL ?? "http://127.0.0.1:8765").replace(/\/+$/, "")
}

async function postFile(endpoint: string, filePath: string, fileName: string, timeoutMs: number) {
  const form = new FormData()
  form.append("file", new Blob([fs.readFileSync(filePath)]), fileName)

  let res: Response
  try {
    res = await fetch(`${ocrServiceUrl()}${endpoint}`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch (err) {
    throw new OcrUnavailableError(err instanceof Error ? err.message : String(err))
  }
  if (!res.ok) throw new OcrUnavailableError(`OCR service error ${res.status}: ${await res.text()}`)
  return (await res.json()) as Record<string, unknown>
}

export async function extractText(
  filePath: string,
  fileName = path.basename(filePath)
): Promise<{ text: string; engine: string | null; confidence: number }> {
  const data = await postFile("/extract", filePath, fileName, 120_000)
  if (!data.success) throw new Error((data.error as string) ?? "OCR_FAILED")
  return {
    text: (data.text as string) ?? "",
    engine: (data.ocr_engine as string) ?? null,
    confidence: Number(data.avg_confidence) || 0,
  }
}

/** JPEG bytes of the first page, or null when the file has no thumbnail. */
export async function renderThumbnail(filePath: string): Promise<Buffer | null> {
  const data = await postFile("/thumbnail", filePath, path.basename(filePath), 30_000)
  return data.thumbnail_b64 ? Buffer.from(String(data.thumbnail_b64), "base64") : null
}

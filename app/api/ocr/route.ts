import { NextRequest, NextResponse } from "next/server"

const OCR_SERVICE_URL = process.env.OCR_SERVICE_URL ?? "http://127.0.0.1:8765"

export const dynamic = "force-dynamic"

export async function POST(req: NextRequest) {
  const contentType = req.headers.get("content-type") ?? ""
  if (!contentType.includes("multipart/form-data")) {
    return NextResponse.json(
      { success: false, error: "Expected multipart/form-data" },
      { status: 400 }
    )
  }

  let formData: FormData
  try {
    formData = await req.formData()
  } catch {
    return NextResponse.json(
      { success: false, error: "Failed to parse form data" },
      { status: 400 }
    )
  }

  const file = formData.get("file")
  if (!file || !(file instanceof File)) {
    return NextResponse.json(
      { success: false, error: "Field 'file' is required" },
      { status: 400 }
    )
  }

  const allowedExts = [".pdf", ".docx", ".xlsx", ".xls", ".png", ".jpg", ".jpeg"]
  const filename = file.name.toLowerCase()
  const hasAllowedExt = allowedExts.some((ext) => filename.endsWith(ext))
  if (!hasAllowedExt) {
    return NextResponse.json(
      {
        success: false,
        error: `Unsupported file type. Allowed: PDF, DOCX, XLSX, PNG, JPG`,
      },
      { status: 400 }
    )
  }

  const MAX_SIZE = 30 * 1024 * 1024
  if (file.size > MAX_SIZE) {
    return NextResponse.json(
      { success: false, error: "File too large (max 30 MB)" },
      { status: 400 }
    )
  }

  let serviceResponse: Response
  try {
    const upstream = new FormData()
    upstream.append("file", file, file.name)

    serviceResponse = await fetch(`${OCR_SERVICE_URL}/extract`, {
      method: "POST",
      body: upstream,
      signal: AbortSignal.timeout(120_000),
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    const isConnRefused =
      msg.includes("ECONNREFUSED") ||
      msg.includes("fetch failed") ||
      msg.includes("connect ECONNREFUSED")

    if (isConnRefused) {
      return NextResponse.json(
        {
          success: false,
          error:
            "OCR service is not running. Start it with: python python/ocr_service.py",
        },
        { status: 503 }
      )
    }

    return NextResponse.json(
      { success: false, error: `OCR service unreachable: ${msg}` },
      { status: 502 }
    )
  }

  let data: Record<string, unknown>
  try {
    data = await serviceResponse.json()
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid response from OCR service" },
      { status: 502 }
    )
  }

  if (!serviceResponse.ok || !data.success) {
    return NextResponse.json(
      { success: false, error: (data.error as string) ?? "OCR processing failed" },
      { status: serviceResponse.status >= 400 ? serviceResponse.status : 500 }
    )
  }

  return NextResponse.json({
    success: true,
    text: data.text as string,
    ocrEngine: data.ocr_engine as string,
    pageCount: data.page_count,
    avgConfidence: data.avg_confidence,
    lineCount: data.line_count,
    sheetCount: data.sheet_count,
  })
}

export async function GET() {
  try {
    const res = await fetch(`${OCR_SERVICE_URL}/health`, {
      signal: AbortSignal.timeout(5_000),
    })
    const data = await res.json()
    return NextResponse.json({ success: true, service: data })
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: "OCR service is not running",
        hint: "python python/ocr_service.py",
      },
      { status: 503 }
    )
  }
}

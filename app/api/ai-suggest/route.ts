import { NextRequest, NextResponse } from "next/server"
import { apiError, requireUser } from "@/lib/auth"
import { suggestDocumentMetadata } from "@/lib/llm"

export async function POST(req: NextRequest) {
  try {
    await requireUser()
    const { ocrText } = await req.json()
    if (typeof ocrText !== "string" || !ocrText.trim()) return NextResponse.json({ success: false, error: "ocrText is required" }, { status: 400 })
    if (ocrText.trim().length < 20) return NextResponse.json({ success: false, error: "OCR text too short to extract metadata" }, { status: 400 })

    try {
      return NextResponse.json({ success: true, metadata: await suggestDocumentMetadata(ocrText.trim()) })
    } catch (err) {
      // The wizard shows why the provider failed (rate limit, missing key, ...).
      return NextResponse.json({ success: false, error: err instanceof Error ? err.message : String(err) }, { status: 500 })
    }
  } catch (err) {
    return apiError(err)
  }
}

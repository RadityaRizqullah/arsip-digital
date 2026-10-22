import { NextRequest, NextResponse } from "next/server"
import { suggestDocumentMetadata } from "@/lib/llm"

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { ocrText } = body

    if (!ocrText?.trim()) {
      return NextResponse.json(
        { success: false, error: "ocrText is required" },
        { status: 400 }
      )
    }

    if (ocrText.trim().length < 20) {
      return NextResponse.json(
        { success: false, error: "OCR text too short to extract metadata" },
        { status: 400 }
      )
    }

    const metadata = await suggestDocumentMetadata(ocrText.trim())

    return NextResponse.json({
      success: true,
      metadata,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    )
  }
}

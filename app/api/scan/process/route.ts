/**
 * POST /api/scan/process
 *
 * Instructs the OCR microservice to:
 *   1. Retrieve the captured image from the scan session.
 *   2. Run document edge detection → perspective-warp crop → enhancement.
 *   3. OCR the processed image with PaddleOCR.
 *   4. Save the processed image to /uploads (same as regular file upload).
 *   5. Return the same OCR payload that /api/ocr returns so the upload workflow
 *      can hand it straight to the AI-suggest and document-save steps.
 *
 * Request body (JSON):
 *   { sessionId: string, enhance?: boolean }
 *
 * Response:
 *   {
 *     success: true,
 *     text: string,
 *     ocr_engine: string,
 *     avg_confidence?: number,
 *     filename: string,      // e.g. "scan_<ts>.png"
 *     fileUrl: string,       // /api/files/<filename>
 *     fileSize: number,
 *     processedImageB64: string,   // base64 PNG of the cropped document
 *   }
 */

import { NextRequest, NextResponse } from "next/server"
import path from "path"
import fs from "fs"
import { requireUser, apiError } from "@/lib/auth"

const OCR_SERVICE_URL = process.env.OCR_SERVICE_URL ?? "http://127.0.0.1:8765"

export const dynamic = "force-dynamic"

export async function POST(req: NextRequest) {
  // Auth
  try {
    await requireUser()
  } catch (err) {
    return apiError(err)
  }

  let body: { sessionId?: string; enhance?: boolean }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON body" }, { status: 400 })
  }

  const { sessionId, enhance = true } = body
  if (!sessionId) {
    return NextResponse.json({ success: false, error: "sessionId is required" }, { status: 400 })
  }

  // Ask OCR service to crop + OCR
  let serviceRes: Response
  try {
    serviceRes = await fetch(`${OCR_SERVICE_URL}/scan/process/${sessionId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enhance }),
    })
  } catch {
    return NextResponse.json(
      { success: false, error: "OCR service unreachable. Ensure python/ocr_service.py is running." },
      { status: 502 }
    )
  }

  if (serviceRes.status === 404) {
    return NextResponse.json(
      { success: false, error: "Scan session not found or expired. Please scan again." },
      { status: 404 }
    )
  }
  if (serviceRes.status === 409) {
    const d = await serviceRes.json()
    return NextResponse.json(
      { success: false, error: d.error ?? "Image not yet captured", status: d.status },
      { status: 409 }
    )
  }
  if (!serviceRes.ok) {
    const text = await serviceRes.text()
    return NextResponse.json({ success: false, error: `OCR service error: ${text}` }, { status: 502 })
  }

  let ocrData: Record<string, unknown>
  try {
    ocrData = await serviceRes.json()
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON from OCR service" }, { status: 502 })
  }

  if (!ocrData.success) {
    return NextResponse.json(
      { success: false, error: ocrData.error ?? "OCR failed" },
      { status: 500 }
    )
  }

  // Save the processed (cropped + enhanced) PNG to /uploads
  const processedB64 = ocrData.processed_image_b64 as string | undefined
  let savedFilename = `scan_${Date.now()}.png`
  let fileUrl = ""
  let fileSize = 0

  if (processedB64) {
    try {
      const imageBuffer = Buffer.from(processedB64, "base64")
      const uploadsDir = path.join(process.cwd(), "uploads")
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true })
      }
      const filePath = path.join(uploadsDir, savedFilename)
      fs.writeFileSync(filePath, imageBuffer)
      fileSize = imageBuffer.length
      fileUrl = `/api/files/${savedFilename}`
    } catch (fsErr) {
      // Non-fatal: OCR result is still usable
      console.error("Failed to save scanned image:", fsErr)
    }
  }

  return NextResponse.json({
    success: true,
    text: ocrData.text ?? "",
    ocr_engine: ocrData.ocr_engine ?? "paddleocr",
    avg_confidence: ocrData.avg_confidence,
    filename: savedFilename,
    fileUrl,
    fileType: "PNG",
    fileSizeKb: Math.round(fileSize / 1024),
    storagePath: savedFilename,
    processedImageB64: processedB64 ?? "",
  })
}

/**
 * POST /api/scan/process
 *
 * Processes a camera-scanned document by:
 *   1. Retrieving the captured image from the scan session (Python OCR service)
 *   2. Running document edge detection → crop → enhancement → OCR
 *   3. Creating a DocumentUploadJob and saving to temp storage
 *   4. Returning the jobId so the frontend can use the standard upload workflow
 *
 * Request body (JSON):
 *   { sessionId: string, enhance?: boolean }
 *
 * Response:
 *   {
 *     success: true,
 *     jobId: string,
 *     extractedText: string,
 *     ocrEngine: string,
 *     avgConfidence?: number
 *   }
 */

import { NextRequest, NextResponse } from "next/server"
import path from "path"
import fs from "fs"
import { requireUser, apiError } from "@/lib/auth"
import { ensureStorageDirs, absTempPath, relTempPath } from "@/lib/storage"
import prisma from "@/lib/db"

const OCR_SERVICE_URL = process.env.OCR_SERVICE_URL ?? "http://127.0.0.1:8765"

export const dynamic = "force-dynamic"

export async function POST(req: NextRequest) {
  // Auth
  try {
    await requireUser()
  } catch (err) {
    return apiError(err)
  }

  let body: { sessionId?: string; enhance?: boolean; corners?: number[][] }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON body" }, { status: 400 })
  }

  const { sessionId, enhance = false, corners } = body
  if (!sessionId) {
    return NextResponse.json({ success: false, error: "sessionId is required" }, { status: 400 })
  }

  // Ask OCR service to crop + OCR
  let serviceRes: Response
  try {
    serviceRes = await fetch(`${OCR_SERVICE_URL}/scan/process/${sessionId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enhance, corners }),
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

  // Create a job and save the processed image to temp storage (same as regular uploads)
  const processedB64 = ocrData.processed_image_b64 as string | undefined
  if (!processedB64) {
    return NextResponse.json(
      { success: false, error: "OCR service did not return processed image" },
      { status: 500 }
    )
  }

  const imageBuffer = Buffer.from(processedB64, "base64")
  const jobId = crypto.randomUUID()
  const ext = ".png"
  const fileSize = imageBuffer.length
  const fileSizeKb = Math.round(fileSize / 1024)
  const fileSizeStr = fileSizeKb >= 1024 ? `${(fileSizeKb / 1024).toFixed(1)} MB` : `${fileSizeKb} KB`

  try {
    ensureStorageDirs()

    // Save to temp storage: storage/temp/<jobId>/original.png
    const absPath = absTempPath(jobId, ext)
    const relPath = relTempPath(jobId, ext)

    fs.mkdirSync(path.dirname(absPath), { recursive: true })
    fs.writeFileSync(absPath, imageBuffer)

    // Get current user for job record
    let user
    try {
      user = await requireUser()
    } catch {
      user = null
    }

    // Create DocumentUploadJob with OCR already complete
    const extractedText = (ocrData.text as string) ?? ""
    const ocrEngine = (ocrData.ocr_engine as string) ?? "paddleocr"

    const job = await prisma.documentUploadJob.create({
      data: {
        id: jobId,
        userId: user?.id ?? null,
        status: "awaiting_review",
        currentStep: 3,  // Skip to step 3 (AI suggest) or 4 (review)
        progress: 100,
        filePath: relPath,
        originalName: `scan_${Date.now()}.png`,
        fileType: "PNG",
        fileSize: fileSizeStr,
        extractedText,
        ocrEngine,
      },
    })

    return NextResponse.json({
      success: true,
      jobId: job.id,
      extractedText,
      ocrEngine,
      avgConfidence: ocrData.avg_confidence,
    })
  } catch (err) {
    console.error("[scan/process] Failed to create job or save file:", err)
    return NextResponse.json(
      { success: false, error: "Failed to save scanned document" },
      { status: 500 }
    )
  }
}

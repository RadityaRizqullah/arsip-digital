/**
 * POST /api/scan/save
 *
 * Saves a camera-scanned document by:
 *   1. Sending confirmed corners to Python OCR microservice (/scan/crop/<sessionId>)
 *   2. Receiving clean, full-color perspective-warped PNG
 *   3. Writing cropped image to storage/temp/<jobId>/original.png (original source)
 *   4. Creating a DocumentUploadJob in "uploaded" state
 *   5. Returning jobId so the caller can trigger standard OCR processing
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
  let user
  try {
    user = await requireUser()
  } catch (err) {
    return apiError(err)
  }

  let body: { sessionId?: string; corners?: number[][] }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON body" }, { status: 400 })
  }

  const { sessionId, corners } = body
  if (!sessionId) {
    return NextResponse.json({ success: false, error: "sessionId is required" }, { status: 400 })
  }

  // Request Python service to crop with confirmed corners
  let serviceRes: Response
  try {
    serviceRes = await fetch(`${OCR_SERVICE_URL}/scan/crop/${sessionId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ corners }),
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
    const d = await serviceRes.json().catch(() => ({}))
    return NextResponse.json(
      { success: false, error: d.error ?? "Image not yet captured" },
      { status: 409 }
    )
  }
  if (!serviceRes.ok) {
    const text = await serviceRes.text().catch(() => "")
    return NextResponse.json({ success: false, error: `OCR service error: ${text}` }, { status: 502 })
  }

  const cropData = await serviceRes.json().catch(() => null)
  const croppedB64 = cropData?.cropped_image_b64 as string | undefined
  if (!croppedB64) {
    return NextResponse.json(
      { success: false, error: "OCR service did not return cropped image" },
      { status: 500 }
    )
  }

  const imageBuffer = Buffer.from(croppedB64, "base64")
  const jobId = crypto.randomUUID()
  const ext = ".png"
  const fileSize = imageBuffer.length
  const fileSizeKb = Math.round(fileSize / 1024)
  const fileSizeStr = fileSizeKb >= 1024 ? `${(fileSizeKb / 1024).toFixed(1)} MB` : `${fileSizeKb} KB`

  try {
    ensureStorageDirs()

    // Save clean cropped image to storage/temp/<jobId>/original.png
    const absPath = absTempPath(jobId, ext)
    const relPath = relTempPath(jobId, ext)

    fs.mkdirSync(path.dirname(absPath), { recursive: true })
    fs.writeFileSync(absPath, imageBuffer)

    const originalName = cropData.filename
      ? cropData.filename.replace(/\.[^/.]+$/, ".png")
      : `scan_${Date.now()}.png`

    // Create DocumentUploadJob ready for standard OCR processing
    const job = await prisma.documentUploadJob.create({
      data: {
        id: jobId,
        userId: user?.id ?? null,
        status: "uploaded",
        currentStep: 1,
        progress: 0,
        filePath: relPath,
        originalName,
        fileType: "PNG",
        fileSize: fileSizeStr,
      },
    })

    return NextResponse.json({
      success: true,
      jobId: job.id,
      filePath: relPath,
      fileType: "PNG",
      fileSize: fileSizeStr,
      originalName: job.originalName,
    })
  } catch (err) {
    console.error("[api/scan/save error]", err)
    return NextResponse.json({ success: false, error: "Failed to save cropped document" }, { status: 500 })
  }
}

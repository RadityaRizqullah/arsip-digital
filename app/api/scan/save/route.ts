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
import { requireUser, apiError } from "@/lib/auth"
import { ocrServiceUrl } from "@/lib/ocr-client"
import { createUploadJob } from "@/lib/upload-job"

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
    serviceRes = await fetch(`${ocrServiceUrl()}/scan/crop/${encodeURIComponent(sessionId)}`, {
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

  try {
    const name = typeof cropData.filename === "string" ? cropData.filename.replace(/\.[^/.]+$/, "") : `scan_${Date.now()}`
    const job = await createUploadJob(user, `${name}.png`, Buffer.from(croppedB64, "base64"))
    return NextResponse.json({
      success: true,
      jobId: job.id,
      filePath: job.filePath,
      fileType: job.fileType,
      fileSize: job.fileSize,
      originalName: job.originalName,
    })
  } catch (err) {
    return apiError(err)
  }
}

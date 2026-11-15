import { NextRequest, NextResponse } from "next/server"
import path from "path"
import fs from "fs"

const OCR_SERVICE_URL = process.env.OCR_SERVICE_URL ?? "http://127.0.0.1:8765"

export const dynamic = "force-dynamic"

/**
 * POST /api/thumbnail
 *
 * Body (JSON): { storagePath: string }
 *   storagePath — filename (no directory) of the already-uploaded document
 *                 inside the `uploads/` directory.
 *
 * Reads the file from disk, forwards it to the Python OCR service's
 * /thumbnail endpoint, saves the resulting JPEG as `thumb_<name>.jpg`
 * in the same `uploads/` directory, and returns:
 *   { success: true, thumbnailUrl: "/api/files/thumb_<name>.jpg" }
 *
 * Non-critical: callers should treat a failure as a soft error and
 * continue without a thumbnail rather than blocking the upload.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const storagePath = body?.storagePath

    if (!storagePath || typeof storagePath !== "string") {
      return NextResponse.json(
        { success: false, error: "storagePath is required" },
        { status: 400 }
      )
    }

    // Resolve and validate the path
    // Supports both:
    //   - Legacy: bare filename inside uploads/ (no slash)
    //   - New: relative path inside storage/ (contains slash, e.g. "documents/<id>/original.pdf")
    const uploadsDir = path.join(process.cwd(), "uploads")
    const storageDir = path.join(process.cwd(), "storage")

    let filePath: string
    let safeName: string
    if (storagePath.includes("/") || storagePath.includes("\\")) {
      // New structured path — resolve relative to storage/
      const normalized = path.normalize(storagePath).replace(/\\/g, "/")
      if (normalized.startsWith("..")) {
        return NextResponse.json({ success: false, error: "Invalid path" }, { status: 400 })
      }
      filePath = path.join(storageDir, normalized)
      safeName = path.basename(filePath)
    } else {
      safeName = path.basename(storagePath)
      filePath = path.join(uploadsDir, safeName)
    }

    if (!fs.existsSync(filePath)) {
      return NextResponse.json(
        { success: false, error: "Source file not found" },
        { status: 404 }
      )
    }

    const ext = path.extname(safeName).toLowerCase()
    const supported = [".pdf", ".png", ".jpg", ".jpeg", ".webp"]
    if (!supported.includes(ext)) {
      return NextResponse.json(
        { success: false, error: `File type '${ext}' is not supported for thumbnail generation` },
        { status: 400 }
      )
    }

    // Read the file and forward to the Python service
    const fileBuffer = fs.readFileSync(filePath)
    const mimeType =
      ext === ".pdf" ? "application/pdf"
      : ext === ".png" ? "image/png"
      : "image/jpeg"

    const formData = new FormData()
    const blob = new Blob([fileBuffer], { type: mimeType })
    formData.append("file", blob, safeName)

    let serviceRes: Response
    try {
      serviceRes = await fetch(`${OCR_SERVICE_URL}/thumbnail`, {
        method: "POST",
        body: formData,
        signal: AbortSignal.timeout(30_000),
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      const isConnRefused =
        msg.includes("ECONNREFUSED") ||
        msg.includes("fetch failed") ||
        msg.includes("connect ECONNREFUSED")
      return NextResponse.json(
        {
          success: false,
          error: isConnRefused
            ? "OCR service is not running — start it with: python python/ocr_service.py"
            : `Thumbnail service unreachable: ${msg}`,
        },
        { status: 503 }
      )
    }

    let data: Record<string, unknown>
    try {
      data = await serviceRes.json()
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid response from thumbnail service" },
        { status: 502 }
      )
    }

    if (!serviceRes.ok || !data.success) {
      return NextResponse.json(
        { success: false, error: (data.error as string) ?? "Thumbnail generation failed" },
        { status: serviceRes.status >= 400 ? serviceRes.status : 500 }
      )
    }

    // Decode the base64 thumbnail and save it alongside the original file
    const thumbB64 = data.thumbnail_b64 as string
    if (!thumbB64) {
      return NextResponse.json(
        { success: false, error: "Thumbnail service returned no image data" },
        { status: 500 }
      )
    }

    const thumbBuffer = Buffer.from(thumbB64, "base64")
    const baseName = path.basename(safeName, ext)
    const thumbFilename = `thumb_${baseName}.jpg`
    const thumbPath = path.join(uploadsDir, thumbFilename)

    fs.writeFileSync(thumbPath, thumbBuffer)

    const thumbnailUrl = `/api/files/${encodeURIComponent(thumbFilename)}`
    return NextResponse.json({ success: true, thumbnailUrl })
  } catch (err) {
    console.error("[thumbnail] error:", err)
    return NextResponse.json(
      { success: false, error: "Internal error during thumbnail generation" },
      { status: 500 }
    )
  }
}

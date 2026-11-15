/**
 * /api/upload/temp
 *
 * Handles temporary file upload and serving for the legacy pre-job-based flow.
 * The primary flow now uses /api/upload-jobs (POST) which creates structured
 * temp dirs under storage/temp/<jobId>/.
 *
 * This route is kept for:
 *  - The IndexedDB-backed fallback (file restored from browser cache on reload)
 *  - Serving temp files during the review step when no jobId is available
 *
 * GET  ?path=<relPath>  — serve a temp file (relative to uploads/temp/)
 * POST                  — save a file to uploads/temp/ and return its path
 * DELETE ?path=<rel>    — delete a temp file
 * PATCH { tempPath }    — move a temp file to permanent uploads/ storage
 */

import { NextRequest, NextResponse } from "next/server"
import path from "path"
import fs from "fs"

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_{2,}/g, "_")
}

const UPLOADS_DIR = path.join(process.cwd(), "uploads")
const TEMP_DIR = path.join(UPLOADS_DIR, "temp")

function ensureTempDir() {
  fs.mkdirSync(TEMP_DIR, { recursive: true })
}

// ── GET — serve temp file ─────────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const tempPath = searchParams.get("path")
    if (!tempPath) return NextResponse.json({ success: false, error: "path required" }, { status: 400 })

    // Resolve inside TEMP_DIR — reject traversal
    const normalized = path.normalize(tempPath).replace(/\\/g, "/")
    if (normalized.startsWith("..") || path.isAbsolute(normalized)) {
      return NextResponse.json({ success: false, error: "Invalid path" }, { status: 400 })
    }

    const tempFilePath = path.join(TEMP_DIR, normalized)
    if (!fs.existsSync(tempFilePath)) {
      return NextResponse.json({ success: false, error: "Temporary file not found" }, { status: 404 })
    }

    const fileBuffer = fs.readFileSync(tempFilePath)
    const ext = path.extname(tempFilePath).toLowerCase()
    const MIME: Record<string, string> = {
      ".pdf": "application/pdf",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ".doc": "application/msword",
      ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      ".xls": "application/vnd.ms-excel",
      ".webp": "image/webp",
      ".tiff": "image/tiff",
      ".tif": "image/tiff",
      ".bmp": "image/bmp",
    }

    return new NextResponse(fileBuffer, {
      headers: {
        "Content-Type": MIME[ext] ?? "application/octet-stream",
        "Content-Disposition": `inline; filename="${path.basename(tempFilePath)}"`,
      },
    })
  } catch (err) {
    console.error("[upload/temp GET] error:", err)
    return NextResponse.json({ success: false, error: "Gagal membaca file sementara." }, { status: 500 })
  }
}

// ── POST — save file to temp storage ─────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    const file = formData.get("file") as File | null
    if (!file) return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 })

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/jpg",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
      "image/webp",
      "image/tiff",
      "image/bmp",
    ]
    const allowedExts = [".pdf", ".jpg", ".jpeg", ".png", ".docx", ".doc", ".xlsx", ".xls", ".webp", ".tiff", ".tif", ".bmp"]
    const ext = path.extname(file.name).toLowerCase()

    if (!allowedTypes.includes(file.type) && !allowedExts.includes(ext)) {
      return NextResponse.json({ success: false, error: "Tipe file tidak didukung." }, { status: 400 })
    }

    const maxSize = 30 * 1024 * 1024
    if (file.size > maxSize) {
      return NextResponse.json({ success: false, error: "Ukuran file melebihi batas 30MB." }, { status: 400 })
    }

    ensureTempDir()

    const safeName = sanitizeFilename(file.name)
    const filename = `${Date.now()}_${safeName}`
    const filePath = path.join(TEMP_DIR, filename)

    const arrayBuffer = await file.arrayBuffer()
    fs.writeFileSync(filePath, Buffer.from(arrayBuffer))

    const fileSizeKb = Math.round(file.size / 1024)
    const fileSize = fileSizeKb >= 1024 ? `${(fileSizeKb / 1024).toFixed(1)} MB` : `${fileSizeKb} KB`

    // Return path relative to TEMP_DIR for use in subsequent requests
    return NextResponse.json({
      success: true,
      tempPath: filename,
      filename,
      fileSize,
      originalName: file.name,
    })
  } catch (err) {
    console.error("[upload/temp POST] error:", err)
    return NextResponse.json({ success: false, error: "Gagal menyimpan file sementara." }, { status: 500 })
  }
}

// ── DELETE — remove a temp file ───────────────────────────────────────────────
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const tempPath = searchParams.get("path")
    if (!tempPath) return NextResponse.json({ success: false, error: "path required" }, { status: 400 })

    const normalized = path.normalize(tempPath).replace(/\\/g, "/")
    if (normalized.startsWith("..") || path.isAbsolute(normalized)) {
      return NextResponse.json({ success: false, error: "Invalid path" }, { status: 400 })
    }

    const filePath = path.join(TEMP_DIR, normalized)
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath)
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("[upload/temp DELETE] error:", err)
    return NextResponse.json({ success: false, error: "Gagal menghapus file sementara." }, { status: 500 })
  }
}

// ── PATCH — promote temp file to permanent uploads/ storage ──────────────────
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json()
    const { tempPath } = body as { tempPath?: string }
    if (!tempPath) return NextResponse.json({ success: false, error: "tempPath required" }, { status: 400 })

    const normalized = path.normalize(tempPath).replace(/\\/g, "/")
    if (normalized.startsWith("..") || path.isAbsolute(normalized)) {
      return NextResponse.json({ success: false, error: "Invalid path" }, { status: 400 })
    }

    const srcPath = path.join(TEMP_DIR, normalized)
    if (!fs.existsSync(srcPath)) {
      return NextResponse.json({ success: false, error: "Temp file not found" }, { status: 404 })
    }

    const filename = path.basename(srcPath)
    const dstPath = path.join(UPLOADS_DIR, filename)

    try {
      fs.renameSync(srcPath, dstPath)
    } catch {
      fs.copyFileSync(srcPath, dstPath)
      fs.unlinkSync(srcPath)
    }

    return NextResponse.json({ success: true, filename })
  } catch (err) {
    console.error("[upload/temp PATCH] error:", err)
    return NextResponse.json({ success: false, error: "Gagal memindahkan file." }, { status: 500 })
  }
}

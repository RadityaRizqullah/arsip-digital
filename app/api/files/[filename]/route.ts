/**
 * GET /api/files/[filename]
 *
 * Legacy file serving route — serves files from the flat uploads/ directory.
 * New documents use /api/storage/[...path] instead.
 * This route is kept for backward compatibility with existing document records
 * that have fileUrl pointing to /api/files/<name>.
 */

import { NextRequest, NextResponse } from "next/server"
import path from "path"
import fs from "fs"

export const dynamic = "force-dynamic"

const MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await params

    const safeName = path.basename(filename)
    if (safeName !== filename || filename.includes("..")) {
      return NextResponse.json({ error: "Invalid filename" }, { status: 400 })
    }

    const filePath = path.join(process.cwd(), "uploads", safeName)

    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: "File tidak ditemukan." }, { status: 404 })
    }

    const ext = path.extname(safeName).toLowerCase()
    const contentType = MIME[ext] ?? "application/octet-stream"
    const fileBuffer = fs.readFileSync(filePath)

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${safeName}"`,
        "Cache-Control": "private, max-age=3600",
      },
    })
  } catch (err) {
    console.error("[files] error:", err)
    return NextResponse.json({ error: "Gagal memuat file." }, { status: 500 })
  }
}

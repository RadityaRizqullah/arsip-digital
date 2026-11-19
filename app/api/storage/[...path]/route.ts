/**
 * GET /api/storage/<relPath>
 *
 * Serves files from storage/ with path traversal protection.
 * Handles both structured paths (temp/<id>/original.pdf, documents/<id>/original.pdf)
 * and is auth-aware: temp files are restricted to their owning user.
 */

import { NextRequest, NextResponse } from "next/server"
import { absFromRel } from "@/lib/storage"
import { currentUser } from "@/lib/auth"
import prisma from "@/lib/db"
import path from "path"
import fs from "fs"

export const dynamic = "force-dynamic"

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
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    // Require authentication
    const user = await currentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { path: segments } = await params
    if (!segments || segments.length === 0) {
      return NextResponse.json({ error: "Path required" }, { status: 400 })
    }

    // Reject any segment that tries to escape
    if (segments.some((s) => s === ".." || s.includes("\\"))) {
      return NextResponse.json({ error: "Invalid path" }, { status: 400 })
    }

    const relPath = segments.join("/")
    let absPath: string
    try {
      absPath = absFromRel(relPath)
    } catch {
      return NextResponse.json({ error: "Invalid path" }, { status: 400 })
    }

    // ── Ownership check for temp files ────────────────────────────────────────
    // Temp paths have the form: temp/<jobId>/original.<ext>
    // Verify the job belongs to the requesting user before serving.
    if (segments[0] === "temp" && segments.length >= 2) {
      const jobId = segments[1]
      const job = await prisma.documentUploadJob.findUnique({
        where: { id: jobId },
        select: { userId: true },
      })
      if (!job || job.userId !== user.id) {
        return NextResponse.json({ error: "File not found" }, { status: 404 })
      }
    }

    if (!fs.existsSync(absPath)) {
      return NextResponse.json({ error: "File not found" }, { status: 404 })
    }

    const ext = path.extname(absPath).toLowerCase()
    const contentType = MIME[ext] ?? "application/octet-stream"
    const fileBuffer = fs.readFileSync(absPath)

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${path.basename(absPath)}"`,
        "Cache-Control": "private, max-age=3600",
      },
    })
  } catch (err) {
    console.error("[storage] error:", err)
    return NextResponse.json({ error: "Gagal memuat file." }, { status: 500 })
  }
}

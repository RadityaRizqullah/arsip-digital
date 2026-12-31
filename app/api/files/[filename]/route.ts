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
import prisma from "@/lib/db"
import { apiError, requireUser } from "@/lib/auth"
import { canViewDocument } from "@/lib/document-access"
import { fileResponse } from "@/lib/storage"

export const dynamic = "force-dynamic"

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const user = await requireUser()
    const { filename } = await params
    if (/[\\/:]/.test(filename) || filename.includes("..")) {
      return NextResponse.json({ error: "Invalid filename" }, { status: 400 })
    }

    const url = `/api/files/${encodeURIComponent(filename)}`
    const doc = await prisma.document.findFirst({
      where: { OR: [{ storagePath: filename }, { fileUrl: url }, { thumbnailUrl: url }] },
      select: { uploadedById: true, deletionStatus: true, deletedAt: true },
    })
    const file = path.join(process.cwd(), "uploads", filename)
    if (!doc || !canViewDocument(user, doc) || !fs.existsSync(file)) {
      return NextResponse.json({ error: "File tidak ditemukan." }, { status: 404 })
    }
    return fileResponse(file)
  } catch (err) {
    return apiError(err)
  }
}

/**
 * GET /api/storage/<relPath>
 *
 * Serves files from storage/. A temp file belongs to its Upload Job's owner; a
 * document's files follow the document's own access rule.
 */

import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { apiError, requireUser } from "@/lib/auth"
import { canViewDocument } from "@/lib/document-access"
import { absFromRel, fileResponse } from "@/lib/storage"
import fs from "fs"

export const dynamic = "force-dynamic"

const notFound = () => NextResponse.json({ error: "File not found" }, { status: 404 })

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const user = await requireUser()
    const { path: segments } = await params
    if (segments.some((s) => s === "" || s === "." || s === ".." || /[\\/:]/.test(s))) {
      return NextResponse.json({ error: "Invalid path" }, { status: 400 })
    }

    const [root, ownerId, ...rest] = segments
    if (!ownerId || rest.length === 0) return notFound()

    if (root === "temp") {
      const job = await prisma.documentUploadJob.findUnique({ where: { id: ownerId }, select: { userId: true } })
      if (!job || job.userId !== user.id) return notFound()
    } else if (root === "documents" || root === "trash") {
      const doc = await prisma.document.findUnique({
        where: { id: ownerId },
        select: { uploadedById: true, deletionStatus: true, deletedAt: true },
      })
      if (!doc || !canViewDocument(user, doc)) return notFound()
    } else {
      return notFound()
    }

    // Stored URLs keep saying documents/ while a pending deletion holds the files in trash/.
    const candidates = root === "documents" ? [segments, ["trash", ownerId, ...rest]] : [segments]
    const file = candidates.map((s) => absFromRel(s.join("/"))).find((p) => fs.existsSync(p))
    return file ? fileResponse(file) : notFound()
  } catch (err) {
    return apiError(err)
  }
}

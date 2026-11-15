import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { apiError, audit, requireUser } from "@/lib/auth"
import fs from "fs"
import path from "path"
import { DOCS_ROOT, TRASH_ROOT } from "@/lib/storage"

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["admin"])
    const { id } = await params

    // 1. Try to find by request ID first
    let request = await prisma.documentDeletionRequest.findUnique({
      where: { id },
      include: { document: true },
    })

    let docId = request?.documentId ?? id
    let doc = request?.document ?? (await prisma.document.findUnique({ where: { id: docId } }))

    if (!doc) {
      return NextResponse.json(
        { success: false, error: "Dokumen tidak ditemukan." },
        { status: 404 }
      )
    }

    if (doc.deletionStatus === "active" && doc.deletedAt === null) {
      return NextResponse.json(
        { success: false, error: "Dokumen sudah dalam status aktif." },
        { status: 400 }
      )
    }

    if (doc.deletionStatus === "deleted") {
      return NextResponse.json(
        { success: false, error: "Dokumen telah dihapus permanen dan tidak dapat dipulihkan." },
        { status: 400 }
      )
    }

    // Verify physical directory exists in storage (either documents or trash) before restoration
    const docDir = path.join(DOCS_ROOT, doc.id)
    const trashDir = path.join(TRASH_ROOT, doc.id)
    const hasDocFiles = fs.existsSync(docDir)
    const hasTrashFiles = fs.existsSync(trashDir)
    
    if (!hasDocFiles && !hasTrashFiles && !doc.storagePath) {
      return NextResponse.json(
        {
          success: false,
          error: "Berkas fisik dokumen tidak ditemukan di penyimpanan. Dokumen tidak dapat dipulihkan.",
        },
        { status: 400 }
      )
    }

    const now = new Date()

    // Move files from trash back to documents if they're in trash
    let filesRestored = false
    if (hasTrashFiles && !hasDocFiles) {
      try {
        fs.mkdirSync(path.dirname(docDir), { recursive: true })
        fs.renameSync(trashDir, docDir)
        filesRestored = true
      } catch (moveErr) {
        console.warn(`[restore] Could not restore files from trash for ${doc.id}:`, moveErr)
      }
    }

    // Transaction: restore document and reject any open deletion request
    const pendingRequest = await prisma.documentDeletionRequest.findFirst({
      where: { documentId: doc.id, status: "pending" },
    })

    await prisma.$transaction([
      prisma.document.update({
        where: { id: doc.id },
        data: {
          deletionStatus: "active",
          deletedAt: null,
          deleted_at: null,
          deletedBy: null,
          deleteReason: "",
        },
      }),
      ...(pendingRequest
        ? [
            prisma.documentDeletionRequest.update({
              where: { id: pendingRequest.id },
              data: {
                status: "rejected",
                approvedBy: user.id,
                reviewedAt: now,
              },
            }),
          ]
        : []),
    ])

    await audit(
      user,
      "restore",
      "Memulihkan Dokumen",
      doc.title,
      `Dokumen dipulihkan ke status aktif oleh ${user.name}. ${filesRestored ? "File dipulihkan dari trash." : ""}`,
      req,
      "SUCCESS"
    )

    return NextResponse.json({
      success: true,
      message: "Dokumen berhasil dipulihkan ke status aktif.",
    })
  } catch (err) {
    return apiError(err)
  }
}

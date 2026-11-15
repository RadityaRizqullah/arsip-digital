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
    const user = await requireUser()
    const { id } = await params

    const body = await req.json().catch(() => ({}))
    const reason = typeof body.reason === "string" ? body.reason.trim() : ""

    if (!reason) {
      return NextResponse.json(
        { success: false, error: "Alasan penghapusan wajib diisi." },
        { status: 400 }
      )
    }

    const doc = await prisma.document.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        uploadedBy: true,
        deletionStatus: true,
        deletedAt: true,
      },
    })

    if (!doc) {
      return NextResponse.json(
        { success: false, error: "Dokumen tidak ditemukan." },
        { status: 404 }
      )
    }

    // Enforce ownership: user must own document unless admin
    const isOwner = doc.uploadedBy === user.name || doc.uploadedBy === user.id
    if (user.role !== "admin" && !isOwner) {
      return NextResponse.json(
        { success: false, error: "Anda hanya dapat mengajukan penghapusan untuk dokumen milik Anda sendiri." },
        { status: 403 }
      )
    }

    // Prevent duplicate deletion request
    if (doc.deletionStatus === "deleted") {
      return NextResponse.json(
        { success: false, error: "Dokumen sudah dihapus permanen." },
        { status: 400 }
      )
    }

    const existingPending = await prisma.documentDeletionRequest.findFirst({
      where: {
        documentId: id,
        status: "pending",
      },
    })

    if (existingPending || doc.deletionStatus === "pending_deletion") {
      return NextResponse.json(
        {
          success: false,
          error: "Permintaan penghapusan untuk dokumen ini sedang menunggu persetujuan admin.",
          requestId: existingPending?.id,
        },
        { status: 409 }
      )
    }

    const now = new Date()

    // Move physical files from storage/documents/{id}/ to storage/trash/{id}/
    const docDir = path.join(DOCS_ROOT, id)
    const trashDir = path.join(TRASH_ROOT, id)
    
    let filesMoved = false
    if (fs.existsSync(docDir)) {
      try {
        // Ensure trash directory exists
        fs.mkdirSync(path.dirname(trashDir), { recursive: true })
        // Move the entire document directory to trash
        fs.renameSync(docDir, trashDir)
        filesMoved = true
      } catch (moveErr) {
        console.warn(`[delete-request] Could not move files to trash for ${id}:`, moveErr)
        // Continue with DB update even if file move fails
      }
    }

    // Execute in transaction
    const [request] = await prisma.$transaction([
      prisma.documentDeletionRequest.create({
        data: {
          documentId: id,
          requestedBy: user.id,
          reason,
          status: "pending",
          requestedAt: now,
        },
      }),
      prisma.document.update({
        where: { id },
        data: {
          deletionStatus: "pending_deletion",
          deletedAt: now,
          deleted_at: now,
          deletedBy: user.name,
          deleteReason: reason,
        },
      }),
    ])

    // Physical storage moved to storage/trash/{id}/
    await audit(
      user,
      "delete_request",
      "Mengajukan Penghapusan Dokumen",
      doc.title,
      `Diajukan oleh ${user.name} (${user.role}). Alasan: "${reason}". Menunggu persetujuan admin. ${filesMoved ? "File dipindahkan ke trash." : ""}`,
      req,
      "SUCCESS"
    )

    return NextResponse.json(
      {
        success: true,
        message: "Permintaan penghapusan dokumen berhasil diajukan dan menunggu persetujuan admin.",
        requestId: request.id,
      },
      { status: 201 }
    )
  } catch (err) {
    return apiError(err)
  }
}

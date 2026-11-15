import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { apiError, audit, requireUser } from "@/lib/auth"
import { deleteDocumentStorage } from "@/lib/storage"
import fs from "fs"
import path from "path"
import { TRASH_ROOT } from "@/lib/storage"

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["admin"])
    const { id } = await params

    // Look up by request ID, or by document ID if a document ID was passed
    let request = await prisma.documentDeletionRequest.findUnique({
      where: { id },
      include: {
        document: true,
        requester: { select: { id: true, name: true } },
      },
    })

    if (!request) {
      request = await prisma.documentDeletionRequest.findFirst({
        where: { documentId: id, status: "pending" },
        include: {
          document: true,
          requester: { select: { id: true, name: true } },
        },
      })
    }

    if (!request) {
      return NextResponse.json(
        { success: false, error: "Permintaan penghapusan tidak ditemukan." },
        { status: 404 }
      )
    }

    if (request.status !== "pending") {
      return NextResponse.json(
        {
          success: false,
          error: `Permintaan penghapusan tidak dapat disetujui karena berstatus "${request.status}".`,
        },
        { status: 400 }
      )
    }

    const docId = request.documentId
    const docTitle = request.document.title
    const storagePath = request.document.storagePath

    // 1. Physically delete storage directory from trash: storage/trash/{id}/
    // Files were already moved to trash when deletion request was created
    const storageResult = deleteDocumentStorage(docId, storagePath)
    if (!storageResult.success) {
      // Record failure in audit log but do not update request status so it remains retryable
      await audit(
        user,
        "approve_deletion_failed",
        "Penghapusan File Fisik Gagal",
        docTitle,
        `Persetujuan penghapusan oleh ${user.name} gagal menghapus file fisik storage/trash/${docId}/: ${storageResult.error}. Permintaan tetap 'pending' untuk dicoba kembali.`,
        req,
        "FAILED"
      )

      return NextResponse.json(
        {
          success: false,
          error: `Gagal menghapus file fisik dokumen dari storage: ${storageResult.error}. Permintaan dapat dicoba kembali.`,
          canRetry: true,
        },
        { status: 500 }
      )
    }

    const now = new Date()

    // 2. Perform DB updates in transaction
    await prisma.$transaction([
      // Update document record to 'deleted' and clear storage paths
      prisma.document.update({
        where: { id: docId },
        data: {
          deletionStatus: "deleted",
          deletedAt: now,
          deleted_at: now,
          storagePath: null,
          fileUrl: null,
          thumbnailUrl: null,
          thumbnailPath: null,
        },
      }),
      // Update deletion request to 'completed'
      prisma.documentDeletionRequest.update({
        where: { id: request.id },
        data: {
          status: "completed",
          approvedBy: user.id,
          reviewedAt: now,
        },
      }),
    ])

    // 3. Record permanent deletion success in audit log
    await audit(
      user,
      "approve_deletion",
      "Menyetujui Penghapusan Permanen Dokumen",
      docTitle,
      `Penghapusan permanen disetujui oleh ${user.name}. Diajukan oleh: ${request.requester.name} pada ${request.requestedAt.toISOString()}. Alasan: "${request.reason}". Seluruh berkas fisik di storage/trash/${docId}/ berhasil dimusnahkan.`,
      req,
      "SUCCESS"
    )

    return NextResponse.json({
      success: true,
      message: "Penghapusan permanen dokumen berhasil disetujui dan seluruh file fisik telah dimusnahkan.",
    })
  } catch (err) {
    return apiError(err)
  }
}

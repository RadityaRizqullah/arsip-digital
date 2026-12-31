/**
 * The deletion lifecycle of a Document. Every transition goes through here:
 *
 *   active --request--> pending_deletion --approve--> deleted
 *     ^                        |
 *     +---- reject/restore ----+          purge removes the record itself
 *
 * Each transition locks the document row, so two people acting on the same
 * document cannot interleave, and puts the files back if the database fails.
 */
import fs from "fs"
import prisma, { Prisma } from "@/lib/db"
import { ApiError } from "@/lib/api-error"
import { audit, type CurrentUser } from "@/lib/auth"
import { isDocumentOwner } from "@/lib/document-access"
import { deleteDocumentStorage, moveDocumentDir, resolveStoredPath } from "@/lib/storage"

const BACK_TO_ACTIVE = {
  deletionStatus: "active",
  deletedAt: null,
  deleted_at: null,
  deletedBy: null,
  deleteReason: "",
}

const lockedDocument = {
  id: true,
  title: true,
  storagePath: true,
  thumbnailUrl: true,
  uploadedById: true,
  deletionStatus: true,
  deletedAt: true,
  deletionRequests: {
    where: { status: "pending" },
    take: 1,
    select: { id: true, reason: true, requestedAt: true, requester: { select: { name: true } } },
  },
} satisfies Prisma.DocumentSelect

type LockedDocument = Prisma.DocumentGetPayload<{ select: typeof lockedDocument }>

async function transition<T>(
  docId: string,
  run: (
    tx: Prisma.TransactionClient,
    doc: LockedDocument,
    moveFiles: (to: "trash" | "documents") => boolean
  ) => Promise<T>
): Promise<T> {
  let undoMove = () => {}
  const moveFiles = (to: "trash" | "documents") => {
    let moved: boolean
    try {
      moved = moveDocumentDir(docId, to)
    } catch (err) {
      console.error(`[deletion] Could not move files of ${docId} to ${to}:`, err)
      throw new ApiError(500, "Berkas dokumen sedang digunakan dan tidak dapat dipindahkan. Silakan coba lagi.")
    }
    if (moved) undoMove = () => void moveDocumentDir(docId, to === "trash" ? "documents" : "trash")
    return moved
  }

  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM documents WHERE id = ${docId} FOR UPDATE`
      const doc = await tx.document.findUnique({ where: { id: docId }, select: lockedDocument })
      if (!doc) throw new ApiError(404, "Dokumen tidak ditemukan.")
      return run(tx, doc, moveFiles)
    })
  } catch (err) {
    try {
      undoMove()
    } catch (undoErr) {
      console.error(`[deletion] Could not move files of ${docId} back:`, undoErr)
    }
    throw err
  }
}

/** The document's Upload Job keeps a copy of its OCR text and metadata. */
const removeUploadJobs = (tx: Prisma.TransactionClient, docId: string) =>
  tx.documentUploadJob.deleteMany({
    where: { status: "completed", finalMetadata: { path: ["documentId"], equals: docId } },
  })

/** Admin screens pass either a Deletion Request id or a document id. */
async function findRequest(id: string) {
  const request =
    (await prisma.documentDeletionRequest.findUnique({ where: { id } })) ??
    (await prisma.documentDeletionRequest.findFirst({ where: { documentId: id, status: "pending" } }))
  if (!request) throw new ApiError(404, "Permintaan penghapusan tidak ditemukan.")
  return request
}

function pendingRequest(doc: LockedDocument, request: { id: string; status: string }, action: string) {
  const pending = doc.deletionRequests[0]
  if (pending?.id !== request.id) {
    const status = request.status === "pending" ? "sudah diproses" : request.status
    throw new ApiError(400, `Permintaan penghapusan tidak dapat ${action} karena berstatus "${status}".`)
  }
  return pending
}

export async function requestDeletion(user: CurrentUser, docId: string, reason: string, req?: Request) {
  if (!reason) throw new ApiError(400, "Alasan penghapusan wajib diisi.")

  const { doc, request, moved } = await transition(docId, async (tx, doc, moveFiles) => {
    if (user.role !== "admin" && !isDocumentOwner(user, doc)) {
      throw new ApiError(403, "Anda hanya dapat mengajukan penghapusan untuk dokumen milik Anda sendiri.")
    }
    if (doc.deletionStatus === "deleted") throw new ApiError(400, "Dokumen sudah dihapus permanen.")
    if (doc.deletionRequests[0] || doc.deletionStatus === "pending_deletion") {
      throw new ApiError(409, "Permintaan penghapusan untuk dokumen ini sedang menunggu persetujuan admin.", {
        requestId: doc.deletionRequests[0]?.id,
      })
    }

    const now = new Date()
    const request = await tx.documentDeletionRequest.create({
      data: { documentId: docId, requestedBy: user.id, reason, status: "pending", requestedAt: now },
    })
    await tx.document.update({
      where: { id: docId },
      data: {
        deletionStatus: "pending_deletion",
        deletedAt: now,
        deleted_at: now,
        deletedBy: user.name,
        deleteReason: reason,
      },
    })
    return { doc, request, moved: moveFiles("trash") }
  })

  await audit(
    user,
    "delete_request",
    "Mengajukan Penghapusan Dokumen",
    doc.title,
    `Diajukan oleh ${user.name} (${user.role}). Alasan: "${reason}". Menunggu persetujuan admin. ${moved ? "File dipindahkan ke trash." : ""}`,
    req
  )
  return request
}

export async function approveDeletion(user: CurrentUser, id: string, req?: Request) {
  const request = await findRequest(id)

  const { doc, pending, storageError } = await transition(request.documentId, async (tx, doc) => {
    const pending = pendingRequest(doc, request, "disetujui")

    // Files go first: if this fails the request stays pending and can be retried.
    const storage = deleteDocumentStorage(doc.id, doc.storagePath, doc.thumbnailUrl)
    if (!storage.success) return { doc, pending, storageError: storage.error }

    const now = new Date()
    await tx.document.update({
      where: { id: doc.id },
      data: {
        deletionStatus: "deleted",
        deletedAt: now,
        deleted_at: now,
        storagePath: null,
        fileUrl: null,
        thumbnailUrl: null,
        thumbnailPath: null,
        // The record stays as proof of deletion; the document's content does not.
        ocrFullText: null,
        ocrSnippet: null,
        applicantNik: "",
      },
    })
    await tx.$executeRaw`UPDATE documents SET embedding = NULL, embedding_skipped = true WHERE id = ${doc.id}`
    await removeUploadJobs(tx, doc.id)
    await tx.documentDeletionRequest.update({
      where: { id: pending.id },
      data: { status: "completed", approvedBy: user.id, reviewedAt: now },
    })
    return { doc, pending, storageError: undefined }
  })

  if (storageError) {
    await audit(
      user,
      "approve_deletion_failed",
      "Penghapusan File Fisik Gagal",
      doc.title,
      `Persetujuan penghapusan oleh ${user.name} gagal menghapus file fisik storage/trash/${doc.id}/: ${storageError}. Permintaan tetap 'pending' untuk dicoba kembali.`,
      req,
      "FAILED"
    )
    throw new ApiError(
      500,
      `Gagal menghapus file fisik dokumen dari storage: ${storageError}. Permintaan dapat dicoba kembali.`,
      { canRetry: true }
    )
  }

  await audit(
    user,
    "approve_deletion",
    "Menyetujui Penghapusan Permanen Dokumen",
    doc.title,
    `Penghapusan permanen disetujui oleh ${user.name}. Diajukan oleh: ${pending.requester.name} pada ${pending.requestedAt.toISOString()}. Alasan: "${pending.reason}". Seluruh berkas fisik di storage/trash/${doc.id}/ berhasil dimusnahkan.`,
    req
  )
}

/** Files, document and any open request return to active together. */
async function reactivate(
  tx: Prisma.TransactionClient,
  user: CurrentUser,
  doc: LockedDocument,
  moveFiles: (to: "trash" | "documents") => boolean
) {
  await tx.documentDeletionRequest.updateMany({
    where: { documentId: doc.id, status: "pending" },
    data: { status: "rejected", approvedBy: user.id, reviewedAt: new Date() },
  })
  await tx.document.update({ where: { id: doc.id }, data: BACK_TO_ACTIVE })
  const moved = moveFiles("documents")
  // An approval that failed halfway has already destroyed the file: it can only be completed.
  if (doc.deletionRequests[0] && doc.storagePath && !fs.existsSync(resolveStoredPath(doc.storagePath))) {
    throw new ApiError(409, "Berkas dokumen sudah tidak ada, sehingga dokumen tidak dapat dipulihkan. Setujui permintaan untuk menuntaskan penghapusan.")
  }
  return moved
}

export async function rejectDeletion(user: CurrentUser, id: string, note: string, req?: Request) {
  const request = await findRequest(id)

  const { doc, pending, moved } = await transition(request.documentId, async (tx, doc, moveFiles) => {
    const pending = pendingRequest(doc, request, "ditolak")
    return { doc, pending, moved: await reactivate(tx, user, doc, moveFiles) }
  })

  await audit(
    user,
    "reject_deletion",
    "Menolak Penghapusan Dokumen",
    doc.title,
    `Permintaan penghapusan ditolak oleh ${user.name}. Diajukan oleh: ${pending.requester.name} pada ${pending.requestedAt.toISOString()}. Alasan awal: "${pending.reason}". Catatan penolakan: "${note || "-"}". Dokumen dipulihkan ke status aktif. ${moved ? "File dipulihkan dari trash." : ""}`,
    req
  )
}

/** Accepts a Deletion Request id or a document id. */
export async function restoreDocument(user: CurrentUser, id: string, req?: Request) {
  const request = await prisma.documentDeletionRequest.findUnique({ where: { id } })

  const { doc, moved } = await transition(request?.documentId ?? id, async (tx, doc, moveFiles) => {
    if (doc.deletionStatus === "active" && doc.deletedAt === null) {
      throw new ApiError(400, "Dokumen sudah dalam status aktif.")
    }
    if (doc.deletionStatus === "deleted") {
      throw new ApiError(400, "Dokumen telah dihapus permanen dan berkas fisiknya telah dimusnahkan. Tidak dapat dipulihkan.")
    }
    return { doc, moved: await reactivate(tx, user, doc, moveFiles) }
  })

  await audit(
    user,
    "restore",
    "Memulihkan Dokumen",
    doc.title,
    `Dokumen dipulihkan ke status aktif oleh ${user.name}. ${moved ? "File dipulihkan dari trash." : ""}`,
    req
  )
}

/** Admin only: remove the records left behind by approved deletions. The audit log stays. */
export async function purgeDeletedDocuments(user: CurrentUser, req?: Request) {
  const documents = await prisma.document.findMany({ where: { deletionStatus: "deleted" }, select: { id: true } })
  let deletedCount = 0
  for (const { id } of documents) {
    try {
      await purgeDocument(user, id, req)
      deletedCount++
    } catch (err) {
      console.error(`[deletion] Could not purge ${id}:`, err)
    }
  }
  return { deletedCount, errorCount: documents.length - deletedCount }
}

/** Remove the record of an approved deletion, with any file that was left behind. */
async function purgeDocument(user: CurrentUser, docId: string, req?: Request) {
  const { doc, storageError } = await transition(docId, async (tx, doc) => {
    const storage = deleteDocumentStorage(doc.id, doc.storagePath, doc.thumbnailUrl)
    if (!storage.success) return { doc, storageError: storage.error }
    await removeUploadJobs(tx, doc.id)
    await tx.document.delete({ where: { id: doc.id } })
    return { doc, storageError: undefined }
  })

  if (storageError) {
    await audit(user, "delete_permanent", "Purge All Tempat Sampah Gagal", doc.title, `Gagal menghapus file fisik dokumen ${doc.id}: ${storageError}`, req, "FAILED")
    throw new ApiError(500, `Gagal menghapus file fisik dokumen: ${storageError}`)
  }

  await audit(
    user,
    "delete_permanent",
    "Purge All Tempat Sampah",
    doc.title,
    `Dokumen ${doc.id} dan seluruh berkas fisiknya dihapus permanen oleh ${user.name}`,
    req
  )
}

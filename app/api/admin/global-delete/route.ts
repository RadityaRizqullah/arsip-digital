import { NextRequest, NextResponse } from "next/server"
import prisma, { Prisma } from "@/lib/db"
import { apiError, requireUser, audit } from "@/lib/auth"

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(["admin"])
    const body = await req.json()
    const { ids, reason } = body

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ success: false, error: "ID dokumen wajib diisi." }, { status: 400 })
    }

    const documents = await prisma.document.findMany({
      where: { id: { in: ids } },
      select: { id: true, title: true, storagePath: true, deletedAt: true },
    })

    if (documents.length === 0) {
      return NextResponse.json({ success: false, error: "Tidak ada dokumen yang ditemukan." }, { status: 404 })
    }

    let deletedCount = 0
    let errorCount = 0

    // Start a transaction for atomic operations
    const results = await prisma.$transaction(
      documents.map((doc) =>
        prisma.document.delete({ where: { id: doc.id } }).catch(() => null)
      )
    )

    // Delete files from storage and audit
    const { deleteDocumentStorage } = await import("@/lib/storage")

    for (let i = 0; i < documents.length; i++) {
      const doc = documents[i]
      const result = results[i]

      if (result !== null) {
        // Physical directory deletion from storage/documents/{id}/
        const storageResult = deleteDocumentStorage(doc.id, doc.storagePath)
        if (!storageResult.success) {
          console.error(`[global-delete] Failed to delete document directory for ${doc.id}: ${storageResult.error}`)
        }

        // Audit log for each deleted document
        try {
          await audit(
            user,
            "delete",
            "Global Delete Dokumen",
            doc.title,
            reason ?? `Dihapus secara global oleh ${user.name}. Berkas fisik dimusnahkan.`,
            req,
            storageResult.success ? "SUCCESS" : "FAILED"
          )
        } catch (auditErr) {
          console.error("[global-delete] Audit failed:", auditErr)
        }

        deletedCount++
      } else {
        errorCount++
      }
    }

    return NextResponse.json({
      success: deletedCount > 0,
      deletedCount,
      errorCount,
      message: errorCount > 0
        ? `${deletedCount} dokumen dihapus, ${errorCount} gagal`
        : `Berhasil menghapus ${deletedCount} dokumen`,
    })
  } catch (err) {
    return apiError(err)
  }
}

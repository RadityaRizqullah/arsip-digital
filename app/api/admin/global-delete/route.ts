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
    const fs = await import("fs")
    const path = await import("path")

    for (let i = 0; i < documents.length; i++) {
      const doc = documents[i]
      const result = results[i]

      if (result !== null) {
        // File deletion is non-critical - log errors but don't fail
        if (doc.storagePath) {
          try {
            const filePath = path.join(process.cwd(), "uploads", doc.storagePath)
            if (fs.existsSync(filePath)) {
              fs.unlinkSync(filePath)
            }
          } catch (e) {
            console.error(`[global-delete] Failed to delete file: ${doc.storagePath}`, e)
          }
        }

        // Audit log for each deleted document
        try {
          await audit(
            user,
            "delete",
            "Global Delete Dokumen",
            doc.title,
            reason ?? `Dihapus secara global oleh ${user.name}`,
            req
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

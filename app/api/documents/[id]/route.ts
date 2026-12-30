import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { apiError, audit, requireUser } from "@/lib/auth"
import { deleteDocumentStorage } from "@/lib/storage"
import { buildDocumentText, generateEmbeddingWithMeta } from "@/lib/embedding"
import { clearDocumentEmbedding, saveDocumentEmbedding } from "@/lib/embedding-reindex"

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser()
    const { id } = await params
    const document = await prisma.document.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        documentNumber: true,
        category: true,
        classificationCode: true,
        year: true,
        date: true,
        fileType: true,
        fileSize: true,
        fileUrl: true,
        storagePath: true,
        uploadedBy: true,
        status: true,
        deletionStatus: true,
        deletedAt: true,
        applicantName: true,
        applicantNik: true,
        rtRw: true,
        verifiedBy: true,
        version: true,
        description: true,
        ocrConfidence: true,
        tags: true,
        ocrSnippet: true,
        ocrFullText: true,
        storageLocation: true,
        thumbnailUrl: true,
        embeddingSkipped: true,
        embeddingModel: true,
        embeddingDim: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    if (!document) {
      return NextResponse.json({ success: false, error: "Dokumen tidak ditemukan." }, { status: 404 })
    }

    // Hide pending_deletion or deleted documents from non-admin users
    if (document.deletionStatus !== "active" || document.deletedAt !== null) {
      if (user.role !== "admin") {
        return NextResponse.json({ success: false, error: "Dokumen tidak ditemukan." }, { status: 404 })
      }
    }

    return NextResponse.json({ success: true, document })
  } catch (err) {
    return apiError(err)
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser()
    const { id } = await params
    const body = await req.json()

    const existing = await prisma.document.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ success: false, error: "Dokumen tidak ditemukan." }, { status: 404 })

    // Build audit details before update
    const changes: string[] = []
    if (body.title && body.title !== existing.title) changes.push(`judul: "${existing.title}" → "${body.title}"`)
    if (body.documentNumber && body.documentNumber !== existing.documentNumber) changes.push(`nomor: "${existing.documentNumber}" → "${body.documentNumber}"`)
    if (body.category && body.category !== existing.category) changes.push(`kategori: "${existing.category}" → "${body.category}"`)
    if (body.year && String(body.year) !== String(existing.year)) changes.push(`tahun: "${existing.year}" → "${body.year}"`)
    if (body.applicantName && body.applicantName !== existing.applicantName) changes.push(`pemohon: "${existing.applicantName}" → "${body.applicantName}"`)
    if (body.description && body.description !== existing.description) changes.push(`deskripsi: "${existing.description.substring(0, 50)}..."`)

    const updateData: any = {
      title: body.title ?? existing.title,
      documentNumber: body.documentNumber ?? existing.documentNumber,
      category: body.category ?? existing.category,
      classificationCode: body.classificationCode ?? existing.classificationCode,
      year: body.year ? parseInt(body.year, 10) : existing.year,
      date: body.date ?? existing.date,
      applicantName: body.applicantName ?? existing.applicantName,
      applicantNik: body.applicantNik ?? existing.applicantNik,
      description: body.description ?? existing.description,
      tags: body.tags ? body.tags.split(",").map((t: string) => t.trim()).filter(Boolean) : existing.tags,
      storageLocation: body.storageLocation ?? existing.storageLocation,
    }

    const updated = await prisma.document.update({
      where: { id },
      data: updateData,
    })

    // Re-embed updated metadata + stored OCR text when semantic search is enabled
    const semanticSetting = await prisma.setting.findUnique({ where: { key: "semantic_search_enabled" } })
    const semanticEnabled = semanticSetting?.value !== "false"
    let responseDoc = updated
    if (semanticEnabled) {
      try {
        const textToEmbed = buildDocumentText({
          title: updated.title,
          documentNumber: updated.documentNumber ?? "",
          category: updated.category,
          year: String(updated.year),
          date: updated.date ?? "",
          applicantName: updated.applicantName ?? "",
          applicantNik: updated.applicantNik ?? "",
          rtRw: updated.rtRw ?? "",
          description: updated.description ?? "",
          tags: Array.isArray(updated.tags) ? updated.tags.join(", ") : "",
          ocrText: updated.ocrFullText ?? undefined,
        })
        const embResult = await generateEmbeddingWithMeta(textToEmbed)
        await saveDocumentEmbedding(id, embResult)
        responseDoc = {
          ...updated,
          embeddingSkipped: false,
          embeddingModel: embResult.model,
          embeddingDim: embResult.dimensions,
        }
      } catch (embErr) {
        console.warn(`[PUT /api/documents/${id}] Re-embed after metadata edit failed:`, embErr)
        await clearDocumentEmbedding(id, true).catch(() => {})
        responseDoc = {
          ...updated,
          embeddingSkipped: true,
          embeddingModel: null,
          embeddingDim: null,
        }
      }
    } else if (changes.length > 0) {
      await clearDocumentEmbedding(id, true).catch(() => {})
      responseDoc = {
        ...updated,
        embeddingSkipped: true,
        embeddingModel: null,
        embeddingDim: null,
      }
    }

    const details = changes.length > 0
      ? `Metadata diubah: ${changes.join(", ")}`
      : `Metadata diperbarui tanpa perubahan signifikan`

    await audit(user, "edit", "Memperbarui Dokumen", updated.title, details, req)
    return NextResponse.json({ success: true, document: responseDoc })
  } catch (err) {
    return apiError(err)
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser()
    const { id } = await params
    const doc = await prisma.document.findUnique({
      where: { id },
      select: { id: true, storagePath: true, title: true, uploadedBy: true, deletionStatus: true },
    })

    if (!doc) {
      return NextResponse.json({ success: false, error: "Dokumen tidak ditemukan." }, { status: 404 })
    }

    // Authorization: Admin can delete any document; staff can only delete their own document
    const isOwner = doc.uploadedBy === user.name || doc.uploadedBy === user.id
    if (user.role !== "admin" && !isOwner) {
      return NextResponse.json(
        { success: false, error: "Anda tidak memiliki izin untuk menghapus dokumen ini. Hanya pemilik atau admin yang berhak." },
        { status: 403 }
      )
    }

    // 1. Physically delete the entire document directory: storage/documents/{id}/
    const storageResult = deleteDocumentStorage(id, doc.storagePath)
    if (!storageResult.success) {
      await audit(
        user,
        "delete",
        "Menghapus Dokumen Fisik Gagal",
        doc.title,
        `Gagal menghapus file fisik storage/documents/${id}/: ${storageResult.error}`,
        req,
        "FAILED"
      )
      return NextResponse.json(
        { success: false, error: `Gagal menghapus file fisik dokumen: ${storageResult.error}` },
        { status: 500 }
      )
    }

    // 2. Remove document record from database
    await prisma.document.delete({ where: { id } })

    // 3. Record permanent deletion in audit log
    await audit(
      user,
      "delete",
      "Menghapus Dokumen Permanen",
      doc.title,
      `Dokumen dan seluruh berkas fisik di storage/documents/${id}/ berhasil dimusnahkan oleh ${user.name}`,
      req,
      "SUCCESS"
    )

    return NextResponse.json({ success: true, message: "Dokumen dan file fisik berhasil dihapus permanen." })
  } catch (err) {
    return apiError(err)
  }
}

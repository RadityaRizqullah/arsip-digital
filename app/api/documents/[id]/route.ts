import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import fs from "fs"
import path from "path"
import { apiError, audit, requireUser } from "@/lib/auth"

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireUser()
    const { id } = await params
    const document = await prisma.document.findUnique({ where: { id }, select: { id: true, title: true, documentNumber: true, category: true, year: true, date: true, fileType: true, fileSize: true, fileUrl: true, storagePath: true, uploadedBy: true, status: true, applicantName: true, applicantNik: true, rtRw: true, verifiedBy: true, version: true, description: true, ocrConfidence: true, tags: true, ocrSnippet: true, ocrFullText: true, storageLocation: true, thumbnailUrl: true, createdAt: true, updatedAt: true } })
    if (!document) return NextResponse.json({ success: false, error: "Dokumen tidak ditemukan." }, { status: 404 })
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

    const details = changes.length > 0
      ? `Metadata diubah: ${changes.join(", ")}`
      : `Metadata diperbarui tanpa perubahan signifikan`

    await audit(user, "edit", "Memperbarui Dokumen", updated.title, details, req)
    return NextResponse.json({ success: true, document: updated })
  } catch (err) {
    return apiError(err)
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser()
    const { id } = await params
    const doc = await prisma.document.findUnique({ where: { id }, select: { id: true, storagePath: true, title: true } })
    if (!doc) return NextResponse.json({ success: false, error: "Dokumen tidak ditemukan." }, { status: 404 })
    if (doc.storagePath) {
      const filePath = path.join(process.cwd(), "uploads", doc.storagePath)
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
    }
    await prisma.document.delete({ where: { id } })
    await audit(user, "delete", "Menghapus Dokumen", doc.title, "Dokumen dihapus secara permanen", req)
    return NextResponse.json({ success: true })
  } catch (err) {
    return apiError(err)
  }
}

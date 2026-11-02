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

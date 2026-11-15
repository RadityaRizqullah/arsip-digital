import { NextRequest, NextResponse } from "next/server"
import prisma, { Prisma } from "@/lib/db"
import { apiError, requireUser, audit } from "@/lib/auth"
import { deleteDocumentStorage } from "@/lib/storage"

export async function GET(req: NextRequest) {
  try {
    await requireUser(["admin"])
    const { searchParams } = new URL(req.url)
    const search = searchParams.get("search") ?? ""
    const limit = Math.min(parseInt(searchParams.get("limit") ?? "50", 10), 200)
    const offset = parseInt(searchParams.get("offset") ?? "0", 10)

    // Only show documents with pending_deletion status
    // Exclude "deleted" status (already approved and permanently deleted)
    const where: Prisma.DocumentWhereInput = {
      deletionStatus: "pending_deletion",
      deletedAt: { not: null },
    }

    if (search.trim()) {
      where.AND = [
        {
          OR: [
            { title: { contains: search, mode: "insensitive" } },
            { documentNumber: { contains: search, mode: "insensitive" } },
          ],
        },
      ]
    }

    const [trash, total] = await prisma.$transaction([
      prisma.document.findMany({
        where,
        orderBy: { deletedAt: "desc" },
        skip: offset,
        take: limit,
        select: {
          id: true,
          title: true,
          documentNumber: true,
          category: true,
          deletionStatus: true,
          deletedAt: true,
          deletedBy: true,
          deleteReason: true,
          fileType: true,
          fileSize: true,
          fileUrl: true,
          storagePath: true,
          createdAt: true,
        },
      }),
      prisma.document.count({ where }),
    ])

    return NextResponse.json({ success: true, trash, total })
  } catch (err) {
    return apiError(err)
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser()
    const body = await req.json()
    if (!body.id) return NextResponse.json({ success: false, error: "ID dokumen wajib diisi." }, { status: 400 })
    const now = new Date()
    await prisma.document.update({
      where: { id: body.id },
      data: {
        deletedAt: now,
        deleted_at: now,
        deletionStatus: "pending_deletion",
        deletedBy: user.name,
        deleteReason: body.reason ?? "Dihapus melalui UI",
      },
    })
    const doc = await prisma.document.findUnique({ where: { id: body.id }, select: { title: true } })
    await audit(user, "delete", "Memindahkan ke Sampah", doc?.title ?? "Dokumen", "Dokumen dipindahkan ke tempat sampah", req)
    return NextResponse.json({ success: true })
  } catch (err) {
    return apiError(err)
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireUser(["admin"])
    const body = await req.json()
    if (!body.id) return NextResponse.json({ success: false, error: "ID dokumen wajib diisi." }, { status: 400 })
    await prisma.document.update({
      where: { id: body.id },
      data: {
        deletedAt: null,
        deleted_at: null,
        deletionStatus: "active",
        deletedBy: null,
        deleteReason: "",
      },
    })
    const doc = await prisma.document.findUnique({ where: { id: body.id }, select: { title: true } })
    await audit(user, "restore", "Memulihkan Dokumen", doc?.title ?? "Dokumen", "Dokumen dipulihkan dari tempat sampah", req)
    return NextResponse.json({ success: true })
  } catch (err) {
    return apiError(err)
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireUser(["admin"])
    const body = await req.json()
    if (!body.id) return NextResponse.json({ success: false, error: "ID dokumen wajib diisi." }, { status: 400 })
    const doc = await prisma.document.findUnique({ where: { id: body.id }, select: { id: true, storagePath: true, title: true } })
    if (!doc) {
      return NextResponse.json({ success: false, error: "Dokumen tidak ditemukan." }, { status: 404 })
    }

    // Physical deletion of entire storage/documents/<id>/ directory
    const storageResult = deleteDocumentStorage(body.id, doc.storagePath)
    if (!storageResult.success) {
      await audit(
        user,
        "delete_permanent",
        "Menghapus Permanen Dokumen Gagal",
        doc.title,
        `Gagal menghapus file fisik storage/documents/${body.id}/: ${storageResult.error}`,
        req,
        "FAILED"
      )
      return NextResponse.json(
        { success: false, error: `Gagal menghapus file fisik dokumen: ${storageResult.error}` },
        { status: 500 }
      )
    }

    await prisma.document.delete({ where: { id: body.id } })
    await audit(
      user,
      "delete_permanent",
      "Menghapus Dokumen Permanen",
      doc.title,
      `Dokumen dan seluruh berkas fisik di storage/documents/${body.id}/ dihapus permanen oleh ${user.name}`,
      req,
      "SUCCESS"
    )
    return NextResponse.json({ success: true })
  } catch (err) {
    return apiError(err)
  }
}

import { NextRequest, NextResponse } from "next/server"
import prisma, { Prisma } from "@/lib/db"
import { apiError, requireUser, audit } from "@/lib/auth"

export async function GET(req: NextRequest) {
  try {
    await requireUser(["admin"])
    const { searchParams } = new URL(req.url)
    const search = searchParams.get("search") ?? ""
    const limit = Math.min(parseInt(searchParams.get("limit") ?? "50", 10), 200)
    const offset = parseInt(searchParams.get("offset") ?? "0", 10)

    const where: Prisma.DocumentWhereInput = { deletedAt: { not: null } }
    if (search.trim()) {
      where.OR = [{ title: { contains: search, mode: "insensitive" } }, { documentNumber: { contains: search, mode: "insensitive" } }]
    }

    const [trash, total] = await prisma.$transaction([
      prisma.document.findMany({
        where,
        orderBy: { deletedAt: "desc" },
        skip: offset,
        take: limit,
        select: { id: true, title: true, documentNumber: true, category: true, deletedAt: true, deletedBy: true, deleteReason: true, fileType: true, fileSize: true, fileUrl: true, storagePath: true, createdAt: true },
      }),
      prisma.document.count({ where: { deletedAt: { not: null } } }),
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
    await prisma.document.update({
      where: { id: body.id },
      data: { deletedAt: new Date(), deletedBy: user.name, deleteReason: body.reason ?? "Dihapus melalui UI" },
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
    const user = await requireUser()
    const body = await req.json()
    if (!body.id) return NextResponse.json({ success: false, error: "ID dokumen wajib diisi." }, { status: 400 })
    await prisma.document.update({
      where: { id: body.id },
      data: { deletedAt: null, deletedBy: null, deleteReason: "" },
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
    const user = await requireUser()
    const body = await req.json()
    if (!body.id) return NextResponse.json({ success: false, error: "ID dokumen wajib diisi." }, { status: 400 })
    const doc = await prisma.document.findUnique({ where: { id: body.id }, select: { storagePath: true, title: true } })
    if (doc?.storagePath) {
      const fs = await import("fs")
      const path = await import("path")
      const filePath = path.join(process.cwd(), "uploads", doc.storagePath)
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
    }
    await prisma.document.delete({ where: { id: body.id } })
    await audit(user, "delete", "Menghapus Permanen", doc?.title ?? "Dokumen", "Dokumen dihapus secara permanen", req)
    return NextResponse.json({ success: true })
  } catch (err) {
    return apiError(err)
  }
}

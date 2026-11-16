import { NextRequest, NextResponse } from "next/server"
import prisma, { Prisma } from "@/lib/db"
import { apiError, requireUser, audit } from "@/lib/auth"
import { deleteDocumentStorage } from "@/lib/storage"

export async function GET(req: NextRequest) {
  try {
    await requireUser(["admin"])
    const { searchParams } = new URL(req.url)
    const search = searchParams.get("search")?.trim() ?? ""
    const statusParam = searchParams.get("status") ?? "all"
    const limit = Math.min(parseInt(searchParams.get("limit") ?? "50", 10), 200)
    const offset = parseInt(searchParams.get("offset") ?? "0", 10)

    const baseWhere: Prisma.DocumentWhereInput = {
      OR: [
        { deletedAt: { not: null } },
        { deletionStatus: { in: ["pending_deletion", "deleted"] } },
      ],
    }

    const where: Prisma.DocumentWhereInput = { ...baseWhere }

    if (statusParam === "pending") {
      where.deletionStatus = "pending_deletion"
      where.deletionRequests = { some: { status: "pending" } }
    } else if (statusParam === "trash") {
      where.deletionStatus = "pending_deletion"
      where.deletionRequests = { none: { status: "pending" } }
    } else if (statusParam === "completed" || statusParam === "deleted") {
      where.OR = [
        { deletionStatus: "deleted" },
        { deletionRequests: { some: { status: "completed" } } },
      ]
    }

    if (search) {
      where.AND = [
        {
          OR: [
            { title: { contains: search, mode: "insensitive" } },
            { documentNumber: { contains: search, mode: "insensitive" } },
            { deleteReason: { contains: search, mode: "insensitive" } },
            { deletedBy: { contains: search, mode: "insensitive" } },
          ],
        },
      ]
    }

    // ponytail: relation lookup for latest deletion request. Upgrade to dedicated historical purge table when volume > 100k.
    const [trash, total, allCount, pendingCount, trashCount, completedCount] =
      await prisma.$transaction([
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
            deletionRequests: {
              orderBy: { requestedAt: "desc" },
              take: 1,
              select: {
                id: true,
                status: true,
                reason: true,
                requestedAt: true,
                reviewedAt: true,
                requester: {
                  select: {
                    id: true,
                    name: true,
                    role: true,
                    department: true,
                  },
                },
                approver: {
                  select: {
                    id: true,
                    name: true,
                    role: true,
                  },
                },
              },
            },
          },
        }),
        prisma.document.count({ where }),
        prisma.document.count({ where: baseWhere }),
        prisma.document.count({
          where: {
            deletionStatus: "pending_deletion",
            deletionRequests: { some: { status: "pending" } },
          },
        }),
        prisma.document.count({
          where: {
            deletionStatus: "pending_deletion",
            deletionRequests: { none: { status: "pending" } },
          },
        }),
        prisma.document.count({
          where: {
            OR: [
              { deletionStatus: "deleted" },
              { deletionRequests: { some: { status: "completed" } } },
            ],
          },
        }),
      ])

    return NextResponse.json({
      success: true,
      trash,
      total,
      counts: {
        all: allCount,
        pending: pendingCount,
        trash: trashCount,
        completed: completedCount,
      },
    })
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

    const doc = await prisma.document.findUnique({
      where: { id: body.id },
      select: { id: true, title: true, deletionStatus: true },
    })

    if (!doc) {
      return NextResponse.json({ success: false, error: "Dokumen tidak ditemukan." }, { status: 404 })
    }

    if (doc.deletionStatus === "deleted") {
      return NextResponse.json(
        {
          success: false,
          error: "Dokumen telah dihapus permanen dan berkas fisiknya telah dimusnahkan. Tidak dapat dipulihkan.",
        },
        { status: 400 },
      )
    }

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

    await audit(
      user,
      "restore",
      "Memulihkan Dokumen",
      doc.title ?? "Dokumen",
      "Dokumen dipulihkan dari tempat sampah",
      req,
    )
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
    const doc = await prisma.document.findUnique({
      where: { id: body.id },
      select: { id: true, storagePath: true, title: true, deletionStatus: true },
    })
    if (!doc) {
      return NextResponse.json({ success: false, error: "Dokumen tidak ditemukan." }, { status: 404 })
    }

    if (doc.storagePath) {
      const storageResult = deleteDocumentStorage(body.id, doc.storagePath)
      if (!storageResult.success) {
        await audit(
          user,
          "delete_permanent",
          "Menghapus Permanen Dokumen Gagal",
          doc.title,
          `Gagal menghapus file fisik storage/documents/${body.id}/: ${storageResult.error}`,
          req,
          "FAILED",
        )
        return NextResponse.json(
          { success: false, error: `Gagal menghapus file fisik dokumen: ${storageResult.error}` },
          { status: 500 },
        )
      }
    }

    await prisma.document.delete({ where: { id: body.id } })
    await audit(
      user,
      "delete_permanent",
      "Menghapus Dokumen Permanen",
      doc.title,
      `Dokumen dan seluruh berkas fisik di storage/documents/${body.id}/ dihapus permanen oleh ${user.name}`,
      req,
      "SUCCESS",
    )
    return NextResponse.json({ success: true })
  } catch (err) {
    return apiError(err)
  }
}

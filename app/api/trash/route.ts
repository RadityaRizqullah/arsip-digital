import { NextRequest, NextResponse } from "next/server"
import prisma, { Prisma } from "@/lib/db"
import { apiError, requireUser } from "@/lib/auth"
import { purgeDeletedDocuments, restoreDocument } from "@/lib/deletion"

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
    const [trash, total, allCount, pendingCount, completedCount] =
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
        completed: completedCount,
      },
    })
  } catch (err) {
    return apiError(err)
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireUser(["admin"])
    const { id } = await req.json()
    if (!id) return NextResponse.json({ success: false, error: "ID dokumen wajib diisi." }, { status: 400 })
    await restoreDocument(user, id, req)
    return NextResponse.json({ success: true })
  } catch (err) {
    return apiError(err)
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireUser(["admin"])
    // Only Purge All: any other document leaves the Archive through a Deletion Request.
    const { all } = await req.json()
    if (all !== true) return NextResponse.json({ success: false, error: "Permintaan tidak valid." }, { status: 400 })
    return NextResponse.json({ success: true, ...(await purgeDeletedDocuments(user, req)) })
  } catch (err) {
    return apiError(err)
  }
}

import { NextRequest, NextResponse } from "next/server"
import prisma, { Prisma } from "@/lib/db"
import { apiError, requireUser } from "@/lib/auth"

export async function GET(req: NextRequest) {
  try {
    await requireUser(["admin"])
    const { searchParams } = new URL(req.url)

    const statusParam = searchParams.get("status")
    const search = searchParams.get("search")?.trim() ?? ""
    const limit = Math.min(parseInt(searchParams.get("limit") ?? "50", 10), 200)
    const offset = Math.max(parseInt(searchParams.get("offset") ?? "0", 10), 0)

    const where: Prisma.DocumentDeletionRequestWhereInput = {}

    // Status filter: defaults to all if empty or 'all', otherwise filter by specified status
    if (statusParam && statusParam !== "all") {
      where.status = statusParam
    }

    if (search) {
      where.OR = [
        { reason: { contains: search, mode: "insensitive" } },
        { document: { title: { contains: search, mode: "insensitive" } } },
        { document: { documentNumber: { contains: search, mode: "insensitive" } } },
        { requester: { name: { contains: search, mode: "insensitive" } } },
      ]
    }

    const [requests, total, pendingCount, approvedCount, rejectedCount, completedCount] =
      await prisma.$transaction([
        prisma.documentDeletionRequest.findMany({
          where,
          orderBy: { requestedAt: "desc" },
          skip: offset,
          take: limit,
          select: {
            id: true,
            documentId: true,
            requestedBy: true,
            approvedBy: true,
            reason: true,
            status: true,
            requestedAt: true,
            reviewedAt: true,
            document: {
              select: {
                id: true,
                title: true,
                documentNumber: true,
                category: true,
                year: true,
                fileType: true,
                fileSize: true,
                storagePath: true,
                deletionStatus: true,
                uploadedBy: true,
                createdAt: true,
              },
            },
            requester: {
              select: {
                id: true,
                name: true,
                identifier: true,
                role: true,
                department: true,
              },
            },
            approver: {
              select: {
                id: true,
                name: true,
                identifier: true,
                role: true,
              },
            },
          },
        }),
        prisma.documentDeletionRequest.count({ where }),
        prisma.documentDeletionRequest.count({ where: { status: "pending" } }),
        prisma.documentDeletionRequest.count({ where: { status: "approved" } }),
        prisma.documentDeletionRequest.count({ where: { status: "rejected" } }),
        prisma.documentDeletionRequest.count({ where: { status: "completed" } }),
      ])

    return NextResponse.json({
      success: true,
      requests,
      total,
      counts: {
        pending: pendingCount,
        approved: approvedCount,
        rejected: rejectedCount,
        completed: completedCount,
        all: pendingCount + approvedCount + rejectedCount + completedCount,
      },
    })
  } catch (err) {
    return apiError(err)
  }
}

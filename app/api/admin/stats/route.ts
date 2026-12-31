import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { requireUser, apiError } from "@/lib/auth"
import { ACTIVE_DOCUMENT } from "@/lib/document-access"
import { ACTIVE } from "@/lib/semantic-index"

export async function GET(req: NextRequest) {
  try {
    await requireUser(["admin"])
    const [rawStats, categories, recentDocs, recentLogs, fileTypeResult] = await prisma.$transaction([
      prisma.$queryRaw<{
        total_documents: number
        total_categories: number
        trash_count: number
        recent_audit_count: number
        archived_count: number
        needs_review_count: number
      }[]>`
        SELECT
          (SELECT COUNT(*)::int FROM documents WHERE ${ACTIVE}) as total_documents,
          (SELECT COUNT(*)::int FROM categories WHERE active=true) as total_categories,
          (SELECT COUNT(*)::int FROM documents WHERE NOT ${ACTIVE}) as trash_count,
          (SELECT COUNT(*)::int FROM audit_logs WHERE "createdAt">NOW()-INTERVAL '1 DAY') as recent_audit_count,
          (SELECT COUNT(*)::int FROM documents WHERE ${ACTIVE} AND status = 'archived') as archived_count,
          (SELECT COUNT(*)::int FROM documents WHERE ${ACTIVE} AND status IN ('needs_review', 'processing')) as needs_review_count
      `,
      prisma.category.findMany({
        where: { active: true },
        orderBy: { name: "asc" },
        take: 6,
        select: { id: true, name: true, code: true, description: true },
      }),
      prisma.document.findMany({
        where: ACTIVE_DOCUMENT,
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          title: true,
          documentNumber: true,
          category: true,
          applicantName: true,
          rtRw: true,
          status: true,
          fileType: true,
          createdAt: true,
        },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          createdAt: true,
          userName: true,
          role: true,
          actionType: true,
          actionName: true,
          targetResource: true,
          ipAddress: true,
        },
      }),
      prisma.document.groupBy({
        by: ["fileType"],
        where: ACTIVE_DOCUMENT,
        _count: { _all: true },
        orderBy: { fileType: "asc" },
      }),
    ])

    const total = Number(rawStats[0]?.total_documents ?? 0)
    const fileTypeDistribution = (fileTypeResult as any[]).map((row) => {
      const type = row.fileType ? row.fileType.toUpperCase() : "DOC"
      const count = row._count?._all ?? (typeof row._count === "number" ? row._count : 1)
      return {
        fileType: type,
        count,
        percentage: total > 0 ? Math.round((count / total) * 100) : 0,
      }
    })

    const serializedLogs = recentLogs.map((log) => ({
      ...log,
      id: log.id.toString(),
      createdAt: log.createdAt.toISOString(),
    }))

    return NextResponse.json({
      success: true,
      stats: rawStats[0] || {
        total_documents: 0,
        total_categories: 0,
        trash_count: 0,
        recent_audit_count: 0,
        archived_count: 0,
        needs_review_count: 0,
      },
      categories,
      recentDocs,
      recentLogs: serializedLogs,
      fileTypeDistribution,
    })
  } catch (err) {
    return apiError(err)
  }
}

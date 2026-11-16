import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { requireUser, apiError } from "@/lib/auth"

export async function GET(req: NextRequest) {
  try {
    await requireUser()
    const [totalDocuments, archivedCount, needsReviewCount, totalCategories, recentDocs, fileTypeResult] =
      await Promise.all([
        prisma.document.count({ where: { deletedAt: null, deletionStatus: "active" } }),
        prisma.document.count({ where: { deletedAt: null, deletionStatus: "active", status: "archived" } }),
        prisma.document.count({
          where: {
            deletedAt: null,
            deletionStatus: "active",
            status: { in: ["needs_review", "processing"] },
          },
        }),
        prisma.category.count({ where: { active: true } }),
        prisma.document.findMany({
          where: { deletedAt: null, deletionStatus: "active" },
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
        prisma.document.groupBy({
          by: ["fileType"],
          where: { deletedAt: null, deletionStatus: "active" },
          _count: { _all: true },
          orderBy: { fileType: "asc" },
        }),
      ])

    const fileTypeDistribution = (fileTypeResult as any[]).map((row) => {
      const type = row.fileType ? row.fileType.toUpperCase() : "DOC"
      const count = row._count?._all ?? (typeof row._count === "number" ? row._count : 1)
      return {
        fileType: type,
        count,
        percentage: totalDocuments > 0 ? Math.round((count / totalDocuments) * 100) : 0,
      }
    })

    return NextResponse.json({
      success: true,
      stats: {
        total_documents: totalDocuments,
        archived_count: archivedCount,
        needs_review_count: needsReviewCount,
        total_categories: totalCategories,
      },
      total_documents: totalDocuments,
      recentDocs,
      fileTypeDistribution,
    })
  } catch (err) {
    return apiError(err)
  }
}

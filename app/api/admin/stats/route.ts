import { NextRequest, NextResponse } from "next/server"
import prisma, { Prisma } from "@/lib/db"
import { requireUser, apiError } from "@/lib/auth"

export async function GET(req: NextRequest) {
  try {
    await requireUser(["admin"])
    const [stats, categories, recentDocs, recentLogs, fileTypeResult] = await prisma.$transaction([
      prisma.$queryRaw<{ total_documents: number; total_categories: number; trash_count: number; recent_audit_count: number }[]>`
        SELECT
          (SELECT COUNT(*)::int FROM documents WHERE "deletedAt" IS NULL AND (deletion_status = 'active' OR deletion_status IS NULL)) as total_documents,
          (SELECT COUNT(*)::int FROM categories WHERE active=true) as total_categories,
          (SELECT COUNT(*)::int FROM documents WHERE "deletedAt" IS NOT NULL OR deletion_status IN ('pending_deletion', 'deleted')) as trash_count,
          (SELECT COUNT(*)::int FROM audit_logs WHERE "createdAt">NOW()-INTERVAL '1 DAY') as recent_audit_count
      `,
      prisma.category.findMany({ where: { active: true }, orderBy: { name: "asc" }, take: 6, select: { id: true, name: true, code: true } }),
      prisma.document.findMany({ where: { deletedAt: null, deletionStatus: "active" }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, title: true, documentNumber: true, category: true, applicantName: true, rtRw: true, status: true, fileType: true, createdAt: true } }),
      prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 5, select: { id: true, createdAt: true, userName: true, actionName: true, targetResource: true, ipAddress: true } }),
      prisma.document.groupBy({
        by: ["fileType"],
        where: { deletedAt: null, deletionStatus: "active", fileType: { not: null }, fileType: { not: "" } },
        _count: true,
      }),
    ])
    const total = Number(stats[0]?.total_documents ?? 0)
    // fileTypeResult type cast needed due to Prisma returning different type structure
    const fileTypeDistribution = (fileTypeResult as any[]).map((row) => ({
      fileType: row.fileType,
      count: "_count" in row ? (row._count as number) : 0,
      percentage: total > 0 ? Math.round(((row._count as number) / total) * 100) : 0,
    }))
    return NextResponse.json({ success: true, stats: stats[0], categories, recentDocs, recentLogs, fileTypeDistribution })
  } catch (err) {
    return apiError(err)
  }
}

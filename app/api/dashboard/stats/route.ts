import { NextRequest, NextResponse } from "next/server"
import prisma, { Prisma } from "@/lib/db"
import { requireUser, apiError } from "@/lib/auth"

export async function GET(req: NextRequest) {
  try {
    await requireUser()
    const totalDocuments = await prisma.document.count({ where: { deletedAt: null, deletionStatus: "active" } })
    const recentDocs = await prisma.document.findMany({
      where: { deletedAt: null, deletionStatus: "active" },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, title: true, documentNumber: true, category: true, applicantName: true, rtRw: true, status: true, fileType: true, createdAt: true },
    })
    const fileTypeResult = await prisma.document.groupBy({
      by: ["fileType"],
      where: { deletedAt: null, deletionStatus: "active", fileType: { not: null }, fileType: { not: "" } },
      _count: true,
    })
    // fileTypeResult type cast needed due to Prisma returning different type structure
    const fileTypeDistribution = (fileTypeResult as any[]).map((row) => ({
      fileType: row.fileType,
      count: "_count" in row ? (row._count as number) : 0,
      percentage: totalDocuments > 0 ? Math.round(((row._count as number) / totalDocuments) * 100) : 0,
    }))
    return NextResponse.json({ success: true, total_documents: totalDocuments, recentDocs, fileTypeDistribution })
  } catch (err) {
    return apiError(err)
  }
}

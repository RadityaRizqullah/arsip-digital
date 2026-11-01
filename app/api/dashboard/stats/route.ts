import { NextRequest, NextResponse } from "next/server"
import pool, { ensureSchema } from "@/lib/db"
import { requireUser, apiError } from "@/lib/auth"

export async function GET(req: NextRequest) {
  try {
    await ensureSchema()
    await requireUser()

    const totalResult = await pool.query(
      `SELECT COUNT(*)::int AS total_documents FROM documents WHERE "deletedAt" IS NULL`
    )

    const recentDocsResult = await pool.query(
      `SELECT id, title, "documentNumber", category, "applicantName", "rtRw", status, "fileType", "createdAt"
       FROM documents
       WHERE "deletedAt" IS NULL
       ORDER BY "createdAt" DESC
       LIMIT 5`
    )

    const fileTypeResult = await pool.query(
      `SELECT "fileType", COUNT(*)::int AS count
       FROM documents
       WHERE "deletedAt" IS NULL AND "fileType" IS NOT NULL AND "fileType" != ''
       GROUP BY "fileType"
       ORDER BY count DESC`
    )

    const total = totalResult.rows[0]?.total_documents ?? 0
    const fileTypeRows: { fileType: string; count: number }[] = fileTypeResult.rows

    const fileTypeDistribution = fileTypeRows.map((row) => ({
      fileType: row.fileType,
      count: row.count,
      percentage: total > 0 ? Math.round((row.count / total) * 100) : 0,
    }))

    return NextResponse.json({
      success: true,
      total_documents: total,
      recentDocs: recentDocsResult.rows,
      fileTypeDistribution,
    })
  } catch (err) {
    return apiError(err)
  }
}

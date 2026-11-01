import { NextRequest, NextResponse } from "next/server"
import pool, { ensureSchema } from "@/lib/db"
import { requireUser, apiError } from "@/lib/auth"

export async function GET(req: NextRequest) {
  try {
    await ensureSchema()
    await requireUser(['admin'])

    const stats = await pool.query(`SELECT
      (SELECT COUNT(*)::int FROM documents WHERE "deletedAt" IS NULL) as total_documents,
      (SELECT COUNT(*)::int FROM categories WHERE active=true) as total_categories,
      (SELECT COUNT(*)::int FROM documents WHERE "deletedAt" IS NOT NULL) as trash_count,
      (SELECT COUNT(*)::int FROM audit_logs WHERE "createdAt">NOW()-INTERVAL '1 DAY') as recent_audit_count
    `)

    const categories = await pool.query(`SELECT id, name, code FROM categories WHERE active=true ORDER BY name LIMIT 6`)

    const recentDocs = await pool.query(`SELECT id, title, "documentNumber", category, "applicantName", "rtRw", status, "fileType", "createdAt" FROM documents WHERE "deletedAt" IS NULL ORDER BY "createdAt" DESC LIMIT 5`)

    const recentLogs = await pool.query(`SELECT id,"createdAt","userName","actionName","targetResource","ipAddress" FROM audit_logs ORDER BY "createdAt" DESC LIMIT 5`)

    const fileTypeResult = await pool.query(
      `SELECT "fileType", COUNT(*)::int AS count
       FROM documents
       WHERE "deletedAt" IS NULL AND "fileType" IS NOT NULL AND "fileType" != ''
       GROUP BY "fileType"
       ORDER BY count DESC`
    )

    const total: number = stats.rows[0]?.total_documents ?? 0
    const fileTypeDistribution = (fileTypeResult.rows as { fileType: string; count: number }[]).map((row) => ({
      fileType: row.fileType,
      count: row.count,
      percentage: total > 0 ? Math.round((row.count / total) * 100) : 0,
    }))

    return NextResponse.json({
      success: true,
      stats: stats.rows[0],
      categories: categories.rows,
      recentDocs: recentDocs.rows,
      recentLogs: recentLogs.rows,
      fileTypeDistribution,
    })
  } catch (err) {
    return apiError(err)
  }
}

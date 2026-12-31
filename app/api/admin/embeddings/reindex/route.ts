import { NextRequest, NextResponse } from "next/server"
import { apiError, audit, requireUser } from "@/lib/auth"
import {
  cancelBulkReindexJob,
  getLatestReindexJob,
  startBulkReindexJob,
} from "@/lib/embedding-reindex"
import { getArchiveEmbeddingStats } from "@/lib/semantic-index"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    await requireUser(["admin"])
    const [job, archiveStats] = await Promise.all([
      getLatestReindexJob(),
      getArchiveEmbeddingStats(),
    ])
    return NextResponse.json({ success: true, job, archiveStats })
  } catch (error) {
    return apiError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(["admin"])
    try {
      const job = await startBulkReindexJob(user.name)
      const archiveStats = await getArchiveEmbeddingStats()
      await audit(
        user,
        "update",
        "Re-embed Dokumen Massal",
        job.targetModel,
        `Memulai re-embedding untuk ${job.totalDocs} dokumen ke ${job.targetModel} (${job.targetDim} dim)`,
        req
      )
      return NextResponse.json({ success: true, job, archiveStats })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg === "REINDEX_ALREADY_RUNNING") {
        return NextResponse.json(
          { success: false, error: "Proses re-embedding sedang berjalan." },
          { status: 409 }
        )
      }
      return NextResponse.json({ success: false, error: msg }, { status: 400 })
    }
  } catch (error) {
    return apiError(error)
  }
}

export async function DELETE() {
  try {
    await requireUser(["admin"])
    const cancelled = await cancelBulkReindexJob()
    return NextResponse.json({ success: true, cancelled })
  } catch (error) {
    return apiError(error)
  }
}

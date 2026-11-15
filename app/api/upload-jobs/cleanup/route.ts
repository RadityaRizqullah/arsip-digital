/**
 * POST /api/upload-jobs/cleanup
 *
 * Safe cleanup of abandoned upload jobs.
 * Rules (from AGENTS.md):
 *   - Only deletes jobs where status is NOT completed, processing_ocr, processing_ai, or awaiting_review
 *     with recent activity
 *   - Abandonment threshold: 7 days of inactivity
 *   - Verifies job is genuinely inactive before deleting
 *   - Deletes the temp directory from disk, then the DB record
 *
 * Intended to be called by a cron job or the admin panel.
 * Requires authentication (admin role enforced separately if needed).
 */

import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { currentUser } from "@/lib/auth"
import { absFromRel, rmDir } from "@/lib/storage"
import path from "path"
import fs from "fs"

export const dynamic = "force-dynamic"

const ABANDON_DAYS = 7
const ABANDON_MS = ABANDON_DAYS * 24 * 60 * 60 * 1000

// Statuses where the job may be cleaned up (not active processing or completed)
const CLEANABLE_STATUSES = new Set(["uploaded", "queued", "failed", "awaiting_review"])

export async function POST(_req: NextRequest) {
  try {
    const user = await currentUser()
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const cutoff = new Date(Date.now() - ABANDON_MS)

    // Find abandoned jobs: stale status, not updated in 7 days
    const abandoned = await prisma.documentUploadJob.findMany({
      where: {
        status: { in: [...CLEANABLE_STATUSES] },
        updatedAt: { lt: cutoff },
      },
      select: { id: true, filePath: true, status: true, updatedAt: true },
    })

    if (abandoned.length === 0) {
      return NextResponse.json({ success: true, cleaned: 0, message: "No abandoned jobs found." })
    }

    let cleaned = 0
    const errors: string[] = []

    for (const job of abandoned) {
      try {
        // Extra safety: re-check status from DB right before deleting
        const fresh = await prisma.documentUploadJob.findUnique({
          where: { id: job.id },
          select: { status: true },
        })
        if (!fresh || !CLEANABLE_STATUSES.has(fresh.status)) {
          continue // Status changed — skip
        }

        // Delete temp file/directory
        if (job.filePath) {
          try {
            if (job.filePath.includes("/") || job.filePath.includes("\\")) {
              const absFile = absFromRel(job.filePath)
              const jobDir = path.dirname(absFile)
              rmDir(jobDir)
            } else {
              // Legacy flat path
              const legacyPath = path.join(process.cwd(), "uploads", job.filePath)
              if (fs.existsSync(legacyPath)) fs.unlinkSync(legacyPath)
            }
          } catch (fsErr) {
            console.warn(`[cleanup] Could not remove files for job ${job.id}:`, fsErr)
            // Continue — delete DB record even if file removal failed
          }
        }

        await prisma.documentUploadJob.delete({ where: { id: job.id } })
        cleaned++
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        errors.push(`job ${job.id}: ${msg}`)
        console.error(`[cleanup] Error cleaning job ${job.id}:`, err)
      }
    }

    return NextResponse.json({
      success: true,
      cleaned,
      total: abandoned.length,
      errors: errors.length > 0 ? errors : undefined,
    })
  } catch (err) {
    console.error("[cleanup] Unexpected error:", err)
    return NextResponse.json({ success: false, error: "Cleanup failed." }, { status: 500 })
  }
}

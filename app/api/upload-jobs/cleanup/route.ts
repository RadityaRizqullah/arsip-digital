import { NextResponse } from "next/server"
import { apiError, requireUser } from "@/lib/auth"
import { cleanupAbandonedUploadJobs } from "@/lib/upload-job"

export const dynamic = "force-dynamic"

// POST /api/upload-jobs/cleanup — remove abandoned jobs (admin only)
export async function POST() {
  try {
    await requireUser(["admin"])
    return NextResponse.json({ success: true, ...(await cleanupAbandonedUploadJobs()) })
  } catch (err) {
    return apiError(err)
  }
}

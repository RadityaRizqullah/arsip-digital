import { NextRequest, NextResponse } from "next/server"
import { apiError, requireUser } from "@/lib/auth"
import { createUploadJob, listOpenUploadJobs } from "@/lib/upload-job"

export const dynamic = "force-dynamic"

// POST /api/upload-jobs — upload file and create a job record
export async function POST(req: NextRequest) {
  try {
    const user = await requireUser()
    if (!req.headers.get("content-type")?.includes("multipart/form-data")) {
      return NextResponse.json({ success: false, error: "Expected multipart/form-data" }, { status: 400 })
    }

    const file = (await req.formData()).get("file")
    if (!(file instanceof File)) return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 })

    const job = await createUploadJob(user, file.name, Buffer.from(await file.arrayBuffer()))
    return NextResponse.json({
      success: true,
      jobId: job.id,
      filePath: job.filePath,
      fileType: job.fileType,
      fileSize: job.fileSize,
      originalName: job.originalName,
    })
  } catch (err) {
    return apiError(err)
  }
}

// GET /api/upload-jobs — list the current user's open jobs
export async function GET(req: NextRequest) {
  try {
    const user = await requireUser()
    const limit = parseInt(new URL(req.url).searchParams.get("limit") ?? "", 10) || 10
    const jobs = await listOpenUploadJobs(user, Math.min(Math.max(limit, 1), 50))
    return NextResponse.json({ success: true, jobs })
  } catch (err) {
    return apiError(err)
  }
}

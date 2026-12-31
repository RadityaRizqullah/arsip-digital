import { NextRequest, NextResponse } from "next/server"
import { apiError, requireUser } from "@/lib/auth"
import { processUploadJob } from "@/lib/upload-job"

export const dynamic = "force-dynamic"

// POST /api/upload-jobs/[id]/process — start background processing, or retry after a failure (owner only)
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser()
    const { status, started } = await processUploadJob(user, (await params).id)
    return NextResponse.json({
      success: true,
      status,
      ...(started ? {} : { message: "Already processing or complete." }),
    })
  } catch (err) {
    return apiError(err)
  }
}

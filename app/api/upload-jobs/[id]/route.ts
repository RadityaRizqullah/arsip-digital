import { NextRequest, NextResponse } from "next/server"
import { apiError, requireUser } from "@/lib/auth"
import { cancelUploadJob, getUploadJob, saveUploadJobDraft } from "@/lib/upload-job"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ id: string }> }

// GET /api/upload-jobs/[id] — fetch current job state (owner only)
export async function GET(_req: NextRequest, { params }: Context) {
  try {
    const user = await requireUser()
    return NextResponse.json({ success: true, job: await getUploadJob(user, (await params).id) })
  } catch (err) {
    return apiError(err)
  }
}

// PATCH /api/upload-jobs/[id] — save the wizard step and metadata draft (owner only)
export async function PATCH(req: NextRequest, { params }: Context) {
  try {
    const user = await requireUser()
    const job = await saveUploadJobDraft(user, (await params).id, await req.json())
    return NextResponse.json({ success: true, job })
  } catch (err) {
    return apiError(err)
  }
}

// DELETE /api/upload-jobs/[id] — cancel a job and remove its file (owner only)
export async function DELETE(_req: NextRequest, { params }: Context) {
  try {
    const user = await requireUser()
    await cancelUploadJob(user, (await params).id)
    return NextResponse.json({ success: true })
  } catch (err) {
    return apiError(err)
  }
}

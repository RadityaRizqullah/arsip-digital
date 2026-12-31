import { NextRequest, NextResponse } from "next/server"
import { apiError, requireUser } from "@/lib/auth"
import { archiveUploadJob } from "@/lib/archival"

export const dynamic = "force-dynamic"

// POST /api/upload-jobs/[id]/confirm — archive the reviewed document (owner only)
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser()
    const result = await archiveUploadJob(user, (await params).id, await req.json(), req)
    return NextResponse.json({ success: true, ...result, documentId: result.id })
  } catch (err) {
    return apiError(err)
  }
}

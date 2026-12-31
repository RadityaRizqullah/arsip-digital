import { NextRequest, NextResponse } from "next/server"
import { archiveMetadataOnly } from "@/lib/archival"
import { apiError, requireUser } from "@/lib/auth"
import { listDocuments } from "@/lib/document-list"

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser()
    const document = await archiveMetadataOnly(user, await req.json(), req)
    return NextResponse.json({ success: true, id: document.id, createdAt: document.createdAt })
  } catch (error) {
    return apiError(error)
  }
}

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser()
    return NextResponse.json({ success: true, ...(await listDocuments(user, new URL(req.url).searchParams)) })
  } catch (error) {
    return apiError(error)
  }
}

import { NextRequest, NextResponse } from "next/server"
import { apiError, requireUser } from "@/lib/auth"
import { requestDeletion } from "@/lib/deletion"

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser()
    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const request = await requestDeletion(user, id, typeof body.reason === "string" ? body.reason.trim() : "", req)

    return NextResponse.json(
      {
        success: true,
        message: "Permintaan penghapusan dokumen berhasil diajukan dan menunggu persetujuan admin.",
        requestId: request.id,
      },
      { status: 201 }
    )
  } catch (err) {
    return apiError(err)
  }
}

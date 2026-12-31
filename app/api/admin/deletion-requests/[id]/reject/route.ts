import { NextRequest, NextResponse } from "next/server"
import { apiError, requireUser } from "@/lib/auth"
import { rejectDeletion } from "@/lib/deletion"

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(["admin"])
    const body = await req.json().catch(() => ({}))
    await rejectDeletion(user, (await params).id, typeof body.reason === "string" ? body.reason.trim() : "", req)
    return NextResponse.json({
      success: true,
      message: "Permintaan penghapusan ditolak. Dokumen telah dipulihkan ke status aktif.",
    })
  } catch (err) {
    return apiError(err)
  }
}

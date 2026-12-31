import { NextRequest, NextResponse } from "next/server"
import { apiError, requireUser } from "@/lib/auth"
import { approveDeletion } from "@/lib/deletion"

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(["admin"])
    await approveDeletion(user, (await params).id, req)
    return NextResponse.json({
      success: true,
      message: "Penghapusan permanen dokumen berhasil disetujui dan seluruh file fisik telah dimusnahkan.",
    })
  } catch (err) {
    return apiError(err)
  }
}

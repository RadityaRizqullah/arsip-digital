import { NextRequest, NextResponse } from "next/server"
import { apiError, requireUser } from "@/lib/auth"
import { restoreDocument } from "@/lib/deletion"

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(["admin"])
    await restoreDocument(user, (await params).id, req)
    return NextResponse.json({ success: true, message: "Dokumen berhasil dipulihkan ke status aktif." })
  } catch (err) {
    return apiError(err)
  }
}

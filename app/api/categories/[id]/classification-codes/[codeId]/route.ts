import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { apiError, requireUser } from "@/lib/auth"

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string; codeId: string }> }) {
  try {
    await requireUser(["admin"])
    const { id: categoryId, codeId } = await params
    const result = await prisma.categoryClassificationCode.deleteMany({ where: { id: codeId, categoryId } })
    if (!result.count) return NextResponse.json({ success: false, error: "Kode klasifikasi tidak ditemukan." }, { status: 404 })
    return NextResponse.json({ success: true })
  } catch (error) {
    return apiError(error)
  }
}

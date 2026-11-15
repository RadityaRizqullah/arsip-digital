import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { apiError, requireUser } from "@/lib/auth"

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireUser(["admin"])
    const { id } = await params
    const { code } = await req.json()
    if (!code?.trim()) return NextResponse.json({ success: false, error: "Kode klasifikasi wajib diisi." }, { status: 400 })
    const classificationCode = await prisma.categoryClassificationCode.update({
      where: { id },
      data: { code: code.trim() },
    })
    return NextResponse.json({ success: true, classificationCode })
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return NextResponse.json({ success: false, error: "Kode klasifikasi tidak ditemukan." }, { status: 404 })
    return apiError(error)
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireUser(["admin"])
    const { id } = await params
    await prisma.categoryClassificationCode.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return NextResponse.json({ success: false, error: "Kode klasifikasi tidak ditemukan." }, { status: 404 })
    return apiError(error)
  }
}

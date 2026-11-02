import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { requireUser, apiError } from "@/lib/auth"

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireUser(["admin"])
    const { id } = await params
    if (admin.id === id) {
      return NextResponse.json({ success: false, error: "Tidak dapat menonaktifkan akun sendiri." }, { status: 400 })
    }
    const { active } = await req.json()
    const user = await prisma.user.update({ where: { id }, data: { active: !!active }, select: { id: true, active: true } })
    return NextResponse.json({ success: true, active: user.active })
  } catch (error: unknown) {
    if ((error as { code?: string }).code === "P2025") return NextResponse.json({ success: false, error: "User tidak ditemukan." }, { status: 404 })
    return apiError(error)
  }
}

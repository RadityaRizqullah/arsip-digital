import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { requireUser, passwordHash, apiError } from "@/lib/auth"

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireUser(["admin"])
    const { id } = await params
    const { newPassword } = await req.json()
    if (!newPassword || newPassword.length < 6) {
      return NextResponse.json({ success: false, error: "Kata sandi baru minimal 6 karakter." }, { status: 400 })
    }
    const hash = await passwordHash(newPassword)
    await prisma.$transaction([
      prisma.user.update({ where: { id }, data: { passwordHash: hash } }),
      prisma.session.deleteMany({ where: { userId: id } }),
    ])
    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    if ((error as { code?: string }).code === "P2025") return NextResponse.json({ success: false, error: "User tidak ditemukan." }, { status: 404 })
    return apiError(error)
  }
}

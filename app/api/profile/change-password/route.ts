import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { requireUser, passwordHash, apiError } from "@/lib/auth"

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser()
    const { currentPassword, newPassword } = await req.json()
    if (!currentPassword || !newPassword) {
      return NextResponse.json({ success: false, error: "Kata sandi lama dan baru wajib diisi." }, { status: 400 })
    }
    if (newPassword.length < 6) {
      return NextResponse.json({ success: false, error: "Kata sandi baru minimal 6 karakter." }, { status: 400 })
    }
    const userWithHash = await prisma.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } })
    const currentHash = await passwordHash(currentPassword)
    if (!userWithHash || userWithHash.passwordHash !== currentHash) {
      return NextResponse.json({ success: false, error: "Kata sandi saat ini tidak sesuai." }, { status: 400 })
    }
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await passwordHash(newPassword) } })
    return NextResponse.json({ success: true })
  } catch (err) {
    return apiError(err)
  }
}

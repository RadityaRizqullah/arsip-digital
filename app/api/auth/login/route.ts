import crypto from "crypto"
import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { audit, COOKIE, passwordHash, type CurrentUser } from "@/lib/auth"

export async function POST(req: NextRequest) {
  try {
    const { identifier, password, rememberMe } = await req.json()
    if (!identifier?.trim() || !password) {
      return NextResponse.json({ success: false, error: "Identitas dan kata sandi wajib diisi." }, { status: 400 })
    }

    const user = await prisma.user.findFirst({
      where: { identifier: identifier.trim(), active: true },
      select: { id: true, name: true, identifier: true, role: true, passwordHash: true },
    })
    if (!user || user.passwordHash !== await passwordHash(password)) {
      return NextResponse.json({ success: false, error: "Identitas atau kata sandi tidak valid." }, { status: 401 })
    }

    const token = crypto.randomBytes(32).toString("hex")
    const expiresAt = new Date(Date.now() + (rememberMe ? 30 : 1) * 24 * 60 * 60 * 1000)
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { lastLogin: new Date() } }),
      prisma.session.create({ data: { token, userId: user.id, expiresAt } }),
    ])
    await audit(user, "login", "Autentikasi Pengguna", "Sistem E-Arsip", "Login berhasil", req)

    const response = NextResponse.json({ success: true, user: { id: user.id, name: user.name, role: user.role } as CurrentUser })
    response.cookies.set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", expires: expiresAt, path: "/" })
    return response
  } catch {
    return NextResponse.json({ success: false, error: "Gagal memproses login." }, { status: 500 })
  }
}

import crypto from "crypto"
import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { audit, COOKIE, passwordHash, type CurrentUser } from "@/lib/auth"

export async function POST(req: NextRequest) {
  try {
    const { identifier, password } = await req.json()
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

    // Extract client IP address from request headers
    const ipAddress = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "-"

    // Fixed 8-hour session lifetime (security policy)
    const token = crypto.randomBytes(32).toString("hex")
    const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000) // 8 hours

    // Clean up expired sessions for this user before creating new session
    await prisma.$transaction([
      prisma.session.deleteMany({ where: { userId: user.id, expiresAt: { lte: new Date() } } }),
      prisma.user.update({ where: { id: user.id }, data: { lastLogin: new Date() } }),
      prisma.session.create({ data: { token, userId: user.id, expiresAt, ipAddress } }),
    ])
    await audit(user as CurrentUser, "login", "Autentikasi Pengguna", "Sistem E-Arsip", "Login berhasil", req)

    const response = NextResponse.json({ success: true, user: { id: user.id, name: user.name, role: user.role } as CurrentUser })
    
    // Security attributes for session cookie:
    // - httpOnly: prevents JavaScript access (XSS protection)
    // - secure: HTTPS-only transmission (production only, allows local dev over HTTP)
    // - sameSite: "lax" prevents CSRF on state-changing operations while allowing navigation from external links
    // - expires: 8-hour absolute session lifetime
    // - path: "/" cookie available across entire application
    response.cookies.set(COOKIE, token, { 
      httpOnly: true, 
      secure: process.env.NODE_ENV === "production", 
      sameSite: "lax", 
      expires: expiresAt, 
      path: "/" 
    })
    return response
  } catch {
    return NextResponse.json({ success: false, error: "Gagal memproses login." }, { status: 500 })
  }
}

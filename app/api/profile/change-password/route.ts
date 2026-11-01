import { NextRequest, NextResponse } from "next/server"
import pool, { ensureSchema } from "@/lib/db"
import { requireUser, passwordHash, apiError } from "@/lib/auth"

export async function POST(req: NextRequest) {
  try {
    await ensureSchema()
    const user = await requireUser()
    const { currentPassword, newPassword } = await req.json()
    if (!currentPassword || !newPassword) {
      return NextResponse.json({ success: false, error: "Kata sandi lama dan baru wajib diisi." }, { status: 400 })
    }
    if (newPassword.length < 6) {
      return NextResponse.json({ success: false, error: "Kata sandi baru minimal 6 karakter." }, { status: 400 })
    }
    const { rows } = await pool.query(`SELECT password_hash FROM users WHERE id = $1`, [user.id])
    const currentHash = await passwordHash(currentPassword)
    if (!rows[0] || rows[0].password_hash !== currentHash) {
      return NextResponse.json({ success: false, error: "Kata sandi saat ini tidak sesuai." }, { status: 400 })
    }
    const newHash = await passwordHash(newPassword)
    await pool.query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [newHash, user.id])
    return NextResponse.json({ success: true })
  } catch (err) {
    return apiError(err)
  }
}

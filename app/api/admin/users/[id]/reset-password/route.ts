import { NextRequest, NextResponse } from "next/server"
import pool, { ensureSchema } from "@/lib/db"
import { requireUser, passwordHash, apiError } from "@/lib/auth"

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await ensureSchema()
    await requireUser(['admin'])
    const { newPassword } = await req.json()
    if (!newPassword || newPassword.length < 6) {
      return NextResponse.json({ success: false, error: "Kata sandi baru minimal 6 karakter." }, { status: 400 })
    }
    const hash = await passwordHash(newPassword)
    const { rows } = await pool.query(
      `UPDATE users SET password_hash = $1 WHERE id = $2 RETURNING id`,
      [hash, params.id]
    )
    if (!rows[0]) return NextResponse.json({ success: false, error: "User tidak ditemukan." }, { status: 404 })
    // Invalidate all existing sessions for this user
    await pool.query(`DELETE FROM sessions WHERE "userId" = $1`, [params.id])
    return NextResponse.json({ success: true })
  } catch (err) {
    return apiError(err)
  }
}

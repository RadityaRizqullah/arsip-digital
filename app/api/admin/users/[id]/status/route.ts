import { NextRequest, NextResponse } from "next/server"
import pool, { ensureSchema } from "@/lib/db"
import { requireUser, apiError } from "@/lib/auth"

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await ensureSchema()
    const admin = await requireUser(['admin'])
    if (admin.id === params.id) {
      return NextResponse.json({ success: false, error: "Tidak dapat menonaktifkan akun sendiri." }, { status: 400 })
    }
    const { active } = await req.json()
    const { rows } = await pool.query(
      `UPDATE users SET active = $1 WHERE id = $2 RETURNING id, active`,
      [!!active, params.id]
    )
    if (!rows[0]) return NextResponse.json({ success: false, error: "User tidak ditemukan." }, { status: 404 })
    return NextResponse.json({ success: true, active: rows[0].active })
  } catch (err) {
    return apiError(err)
  }
}

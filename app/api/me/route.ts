import { NextResponse } from "next/server"
import { currentUser, apiError } from "@/lib/auth"
import pool, { ensureSchema } from "@/lib/db"

export async function GET() {
  try {
    await ensureSchema()
    const me = await currentUser()
    if (!me) return NextResponse.json({ success: false, error: "Unauthenticated" }, { status: 401 })
    const { rows } = await pool.query(
      `SELECT id, name, identifier, role, nip, email, phone, department, last_login FROM users WHERE id = $1`,
      [me.id]
    )
    if (!rows[0]) return NextResponse.json({ success: false, error: "User not found" }, { status: 404 })
    return NextResponse.json({ success: true, user: rows[0] })
  } catch (err) {
    return apiError(err)
  }
}

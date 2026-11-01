import { NextRequest, NextResponse } from "next/server"
import pool, { ensureSchema } from "@/lib/db"
import { requireUser, apiError } from "@/lib/auth"

export async function GET() {
  try {
    await ensureSchema()
    const user = await requireUser()
    const { rows } = await pool.query(
      `SELECT id, name, identifier, role, nip, email, phone, department, last_login, "createdAt" FROM users WHERE id = $1`,
      [user.id]
    )
    return NextResponse.json({ success: true, user: rows[0] })
  } catch (err) {
    return apiError(err)
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await ensureSchema()
    const user = await requireUser()
    const { name, nip, email, phone, department } = await req.json()
    if (!name?.trim()) return NextResponse.json({ success: false, error: "Nama wajib diisi." }, { status: 400 })
    const { rows } = await pool.query(
      `UPDATE users SET name=$1, nip=$2, email=$3, phone=$4, department=$5 WHERE id=$6
       RETURNING id, name, identifier, role, nip, email, phone, department, last_login`,
      [name.trim(), nip ?? '', email ?? '', phone ?? '', department ?? '', user.id]
    )
    return NextResponse.json({ success: true, user: rows[0] })
  } catch (err) {
    return apiError(err)
  }
}

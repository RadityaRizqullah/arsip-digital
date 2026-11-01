import { NextRequest, NextResponse } from "next/server"
import pool, { ensureSchema } from "@/lib/db"
import { requireUser, passwordHash, apiError } from "@/lib/auth"

export async function GET() {
  try {
    await ensureSchema()
    await requireUser(['admin'])
    const { rows } = await pool.query(
      `SELECT id, name, identifier, role, nip, email, phone, department, active,
              last_login AS "lastLogin", "createdAt"
       FROM users ORDER BY "createdAt" DESC`
    )
    return NextResponse.json({ success: true, users: rows })
  } catch (err) {
    return apiError(err)
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSchema()
    await requireUser(['admin'])
    const { name, identifier, password, nip, email, phone, role, department, active } = await req.json()
    if (!name?.trim() || !identifier?.trim() || !password) {
      return NextResponse.json({ success: false, error: "Nama, username login, dan kata sandi wajib diisi." }, { status: 400 })
    }
    if (!['admin', 'asn'].includes(role)) {
      return NextResponse.json({ success: false, error: "Role tidak valid." }, { status: 400 })
    }
    const hash = await passwordHash(password)
    const { rows } = await pool.query(
      `INSERT INTO users (name, identifier, password_hash, role, nip, email, phone, department, active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, name, identifier, role, nip, email, phone, department, active, last_login AS "lastLogin", "createdAt"`,
      [name.trim(), identifier.trim(), hash, role, nip ?? '', email ?? '', phone ?? '', department ?? '', active !== false]
    )
    return NextResponse.json({ success: true, user: rows[0] }, { status: 201 })
  } catch (err: unknown) {
    if (err instanceof Error && err.message.includes('unique')) {
      return NextResponse.json({ success: false, error: "Username login sudah digunakan." }, { status: 409 })
    }
    return apiError(err)
  }
}

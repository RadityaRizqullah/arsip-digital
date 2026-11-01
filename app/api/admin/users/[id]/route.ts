import { NextRequest, NextResponse } from "next/server"
import pool, { ensureSchema } from "@/lib/db"
import { requireUser, apiError } from "@/lib/auth"

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await ensureSchema()
    await requireUser(['admin'])
    const { name, identifier, nip, email, phone, role, department } = await req.json()
    if (!name?.trim()) {
      return NextResponse.json({ success: false, error: "Nama wajib diisi." }, { status: 400 })
    }
    if (role && !['admin', 'asn'].includes(role)) {
      return NextResponse.json({ success: false, error: "Role tidak valid." }, { status: 400 })
    }
    const { rows } = await pool.query(
      `UPDATE users SET
         name = COALESCE($1, name),
         identifier = COALESCE(NULLIF($2,''), identifier),
         nip = COALESCE($3, nip),
         email = COALESCE($4, email),
         phone = COALESCE($5, phone),
         role = COALESCE($6, role),
         department = COALESCE($7, department)
       WHERE id = $8
       RETURNING id, name, identifier, role, nip, email, phone, department, active, last_login AS "lastLogin", "createdAt"`,
      [name.trim(), identifier?.trim() ?? '', nip ?? '', email ?? '', phone ?? '', role ?? null, department ?? '', params.id]
    )
    if (!rows[0]) return NextResponse.json({ success: false, error: "User tidak ditemukan." }, { status: 404 })
    return NextResponse.json({ success: true, user: rows[0] })
  } catch (err: unknown) {
    if (err instanceof Error && err.message.includes('unique')) {
      return NextResponse.json({ success: false, error: "Username login sudah digunakan." }, { status: 409 })
    }
    return apiError(err)
  }
}

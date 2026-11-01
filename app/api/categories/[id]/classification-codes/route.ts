import { NextRequest, NextResponse } from "next/server"
import pool, { ensureSchema } from "@/lib/db"
import { apiError, audit, requireUser } from "@/lib/auth"

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSchema()
    await requireUser()
    const { id } = await params
    const { rows } = await pool.query(
      `SELECT * FROM category_classification_codes WHERE "categoryId"=$1 ORDER BY code`,
      [id]
    )
    return NextResponse.json({ success: true, codes: rows })
  } catch (e) {
    return apiError(e)
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSchema()
    const u = await requireUser(["admin"])
    const { id } = await params
    const b = await req.json()
    const code = b.code?.trim().toUpperCase()
    if (!code) {
      return NextResponse.json(
        { success: false, error: "Kode klasifikasi wajib diisi." },
        { status: 400 }
      )
    }
    // Validate category exists
    const { rows: catRows } = await pool.query(`SELECT name FROM categories WHERE id=$1`, [id])
    if (!catRows[0]) {
      return NextResponse.json(
        { success: false, error: "Kategori tidak ditemukan." },
        { status: 404 }
      )
    }
    const { rows } = await pool.query(
      `INSERT INTO category_classification_codes("categoryId", code) VALUES($1,$2) RETURNING *`,
      [id, code]
    )
    await audit(u, "edit", "Menambahkan Kode Klasifikasi", catRows[0].name, `Kode "${code}" ditambahkan`, req)
    return NextResponse.json({ success: true, codeEntry: rows[0] }, { status: 201 })
  } catch (e: any) {
    if (e?.code === "23505") {
      return NextResponse.json(
        { success: false, error: "Kode klasifikasi sudah ada di kategori ini." },
        { status: 409 }
      )
    }
    return apiError(e)
  }
}

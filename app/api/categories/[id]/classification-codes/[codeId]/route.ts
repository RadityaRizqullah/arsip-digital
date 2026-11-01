import { NextRequest, NextResponse } from "next/server"
import pool, { ensureSchema } from "@/lib/db"
import { apiError, audit, requireUser } from "@/lib/auth"

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; codeId: string }> }
) {
  try {
    await ensureSchema()
    const u = await requireUser(["admin"])
    const { id, codeId } = await params
    const { rows } = await pool.query(
      `DELETE FROM category_classification_codes WHERE id=$1 AND "categoryId"=$2 RETURNING code`,
      [codeId, id]
    )
    if (!rows[0]) {
      return NextResponse.json(
        { success: false, error: "Kode klasifikasi tidak ditemukan." },
        { status: 404 }
      )
    }
    const { rows: catRows } = await pool.query(`SELECT name FROM categories WHERE id=$1`, [id])
    await audit(
      u,
      "delete",
      "Menghapus Kode Klasifikasi",
      catRows[0]?.name ?? id,
      `Kode "${rows[0].code}" dihapus`,
      req
    )
    return NextResponse.json({ success: true })
  } catch (e) {
    return apiError(e)
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; codeId: string }> }
) {
  try {
    await ensureSchema()
    const u = await requireUser(["admin"])
    const { id, codeId } = await params
    const b = await req.json()
    const code = b.code?.trim().toUpperCase()
    if (!code) {
      return NextResponse.json(
        { success: false, error: "Kode klasifikasi wajib diisi." },
        { status: 400 }
      )
    }
    const { rows } = await pool.query(
      `UPDATE category_classification_codes SET code=$1 WHERE id=$2 AND "categoryId"=$3 RETURNING *`,
      [code, codeId, id]
    )
    if (!rows[0]) {
      return NextResponse.json(
        { success: false, error: "Kode klasifikasi tidak ditemukan." },
        { status: 404 }
      )
    }
    const { rows: catRows } = await pool.query(`SELECT name FROM categories WHERE id=$1`, [id])
    await audit(
      u,
      "edit",
      "Memperbarui Kode Klasifikasi",
      catRows[0]?.name ?? id,
      `Kode diperbarui menjadi "${code}"`,
      req
    )
    return NextResponse.json({ success: true, codeEntry: rows[0] })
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

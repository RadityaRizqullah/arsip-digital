import { NextRequest, NextResponse } from "next/server"
import pool, { ensureSchema } from "@/lib/db"
import { apiError, audit, requireUser } from "@/lib/auth"

export async function GET(req: NextRequest) {
  try {
    await ensureSchema()
    await requireUser()
    const { searchParams } = new URL(req.url)
    const search = searchParams.get("search") || ""
    const limit = Math.min(parseInt(searchParams.get("limit") ?? "50", 10), 200)
    const offset = parseInt(searchParams.get("offset") ?? "0", 10)

    const { rows, rowCount } = await pool.query(
      `SELECT id, title, "documentNumber", category, "deletedAt", "deletedBy", "deleteReason", "fileType", "fileSize", "fileUrl", "storagePath", "createdAt"
       FROM documents
       WHERE "deletedAt" IS NOT NULL
         AND (title ILIKE $1 OR "documentNumber" ILIKE $1)
       ORDER BY "deletedAt" DESC
       LIMIT $2 OFFSET $3`,
      [`%${search}%`, limit, offset]
    )

    const total = await pool.query(`SELECT COUNT(*)::int FROM documents WHERE "deletedAt" IS NOT NULL`)
    return NextResponse.json({ success: true, trash: rows, total: total.rows[0].count })
  } catch (err) {
    return apiError(err)
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSchema()
    const user = await requireUser()
    const body = await req.json()

    if (!body.id) return NextResponse.json({ success: false, error: "ID dokumen wajib diisi." }, { status: 400 })

    const client = await pool.connect()
    try {
      await client.query(
        `UPDATE documents SET "deletedAt"=NOW(),"deletedBy"=$1,"deleteReason"=COALESCE($2,'') WHERE id=$3`,
        [user.name, body.reason ?? "Dihapus melalui UI", body.id]
      )
      const doc = await client.query(`SELECT title FROM documents WHERE id=$1`, [body.id])
      await audit(user, "delete", "Memindahkan ke Sampah", doc.rows[0]?.title ?? "Dokumen", "Dokumen dipindahkan ke tempat sampah", req)
      return NextResponse.json({ success: true })
    } finally {
      client.release()
    }
  } catch (err) {
    return apiError(err)
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await ensureSchema()
    const user = await requireUser()
    const body = await req.json()

    if (!body.id) return NextResponse.json({ success: false, error: "ID dokumen wajib diisi." }, { status: 400 })

    const client = await pool.connect()
    try {
      await client.query(
        `UPDATE documents SET "deletedAt"=NULL,"deletedBy"=NULL,"deleteReason"='' WHERE id=$1`,
        [body.id]
      )
      const doc = await client.query(`SELECT title FROM documents WHERE id=$1`, [body.id])
      await audit(user, "restore", "Memulihkan Dokumen", doc.rows[0]?.title ?? "Dokumen", "Dokumen dipulihkan dari tempat sampah", req)
      return NextResponse.json({ success: true })
    } finally {
      client.release()
    }
  } catch (err) {
    return apiError(err)
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await ensureSchema()
    const user = await requireUser()
    const body = await req.json()

    if (!body.id) return NextResponse.json({ success: false, error: "ID dokumen wajib diisi." }, { status: 400 })

    const client = await pool.connect()
    try {
      const doc = await client.query(`SELECT "storagePath", title FROM documents WHERE id=$1`, [body.id])
      if (doc.rows[0]?.storagePath) {
        const filePath = path.join(process.cwd(), "uploads", doc.rows[0].storagePath)
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
      }
      await client.query(`DELETE FROM documents WHERE id=$1`, [body.id])
      await audit(user, "delete", "Menghapus Permanen", doc.rows[0]?.title ?? "Dokumen", "Dokumen dihapus secara permanen", req)
      return NextResponse.json({ success: true })
    } finally {
      client.release()
    }
  } catch (err) {
    return apiError(err)
  }
}
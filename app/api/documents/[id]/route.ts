import { NextRequest, NextResponse } from "next/server"
import pool, { ensureSchema } from "@/lib/db"
import fs from "fs"
import path from "path"
import { apiError, audit, requireUser } from "@/lib/auth"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSchema()
    await requireUser()
    const { id } = await params

    const client = await pool.connect()
    try {
      const result = await client.query(
        `SELECT
          id, title, "documentNumber", category, year, date,
          "fileType", "fileSize", "fileUrl", "storagePath",
          "uploadedBy", status,
          "applicantName", "applicantNik", "rtRw",
          "verifiedBy", version, description,
          "ocrConfidence", tags, "ocrSnippet", "ocrFullText",
          "storageLocation", "thumbnailUrl", "createdAt", "updatedAt"
        FROM documents WHERE id = $1`,
        [id]
      )

      if (result.rows.length === 0) {
        return NextResponse.json({ success: false, error: "Dokumen tidak ditemukan." }, { status: 404 })
      }

      return NextResponse.json({ success: true, document: result.rows[0] })
    } finally {
      client.release()
    }
  } catch (err) {
    return apiError(err)
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSchema()
    const user = await requireUser()
    const { id } = await params

    const client = await pool.connect()
    try {
      const result = await client.query(
        `SELECT id, "storagePath", title FROM documents WHERE id = $1`,
        [id]
      )

      if (result.rows.length === 0) {
        return NextResponse.json({ success: false, error: "Dokumen tidak ditemukan." }, { status: 404 })
      }

      const doc = result.rows[0]

      if (doc.storagePath) {
        const filePath = path.join(process.cwd(), "uploads", doc.storagePath)
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath)
        }
      }

      await client.query(`DELETE FROM documents WHERE id = $1`, [id])
      await audit(user, "delete", "Menghapus Dokumen", doc.title, "Dokumen dihapus secara permanen", req)

      return NextResponse.json({ success: true })
    } finally {
      client.release()
    }
  } catch (err) {
    return apiError(err)
  }
}

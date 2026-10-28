import { NextRequest, NextResponse } from "next/server"
import pool, { ensureSchema } from "@/lib/db"
import { generateEmbedding, buildDocumentText } from "@/lib/embedding"

export interface SaveDocumentBody {
  title: string
  documentNumber: string
  category: string
  year: string
  date: string
  fileType?: string
  fileSize?: string
  fileUrl?: string
  storagePath?: string
  uploadedBy?: string
  applicantName: string
  applicantNik: string
  rtRw: string
  description: string
  tags: string
  ocrSnippet?: string
  ocrFullText?: string
  storageLocation: string
  ocrConfidence?: number
}

export async function POST(req: NextRequest) {
  try {
    await ensureSchema()
    const body: SaveDocumentBody = await req.json()

    const requiredFields = ["title", "applicantName", "category", "year"] as const
    for (const field of requiredFields) {
      if (!body[field]?.trim()) {
        return NextResponse.json(
          { success: false, error: `Field '${field}' is required` },
          { status: 400 }
        )
      }
    }

    const textToEmbed = buildDocumentText({
      title: body.title,
      documentNumber: body.documentNumber ?? "",
      category: body.category,
      year: body.year,
      date: body.date ?? "",
      applicantName: body.applicantName,
      applicantNik: body.applicantNik ?? "",
      rtRw: body.rtRw ?? "",
      description: body.description ?? "",
      tags: body.tags ?? "",
      ocrText: body.ocrFullText,
    })

    let embedding: number[] | null = null
    try {
      embedding = await generateEmbedding(textToEmbed)
    } catch {
      embedding = null
    }

    const tagsArray = (body.tags ?? "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)

    const vectorStr = embedding ? `[${embedding.join(",")}]` : null

    const client = await pool.connect()
    try {
      const result = await client.query(
        `INSERT INTO documents (
          title, "documentNumber", category, year, date,
          "fileType", "fileSize", "fileUrl", "storagePath", "uploadedBy", status,
          "applicantName", "applicantNik", "rtRw",
          description, tags, "ocrSnippet", "ocrFullText",
          "storageLocation", "ocrConfidence", embedding
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9, $10, 'archived',
          $11, $12, $13,
          $14, $15, $16, $17,
          $18, $19, CASE WHEN $20::text IS NULL THEN NULL ELSE $20::vector END
        ) RETURNING id, "createdAt"`,
        [
          body.title,
          body.documentNumber ?? "",
          body.category,
          parseInt(body.year, 10) || 0,
          body.date ?? "",
          body.fileType ?? "PDF",
          body.fileSize ?? "",
          body.fileUrl ?? null,
          body.storagePath ?? null,
          body.uploadedBy ?? "system",
          body.applicantName,
          body.applicantNik ?? "",
          body.rtRw ?? "",
          body.description ?? "",
          tagsArray,
          body.ocrSnippet ?? null,
          body.ocrFullText ?? null,
          body.storageLocation ?? "",
          body.ocrConfidence ?? 0,
          vectorStr,
        ]
      )

      return NextResponse.json({
        success: true,
        id: result.rows[0].id,
        createdAt: result.rows[0].createdAt,
      })
    } finally {
      client.release()
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    )
  }
}

export async function GET(req: NextRequest) {
  try {
    await ensureSchema()
    const { searchParams } = new URL(req.url)
    const category = searchParams.get("category")
    const year = searchParams.get("year")
    const status = searchParams.get("status")
    const search = searchParams.get("search")
    const uploadedBy = searchParams.get("uploadedBy")
    const limit = Math.min(parseInt(searchParams.get("limit") ?? "50", 10), 200)
    const offset = parseInt(searchParams.get("offset") ?? "0", 10)

    const conditions: string[] = []
    const params: unknown[] = []
    let paramIdx = 1

    if (category) {
      conditions.push(`category ILIKE $${paramIdx}`)
      params.push(`%${category}%`)
      paramIdx++
    }
    if (year) {
      conditions.push(`year = $${paramIdx}`)
      params.push(parseInt(year, 10))
      paramIdx++
    }
    if (status) {
      conditions.push(`status = $${paramIdx}`)
      params.push(status)
      paramIdx++
    }
    if (uploadedBy) {
      conditions.push(`"uploadedBy" = $${paramIdx}`)
      params.push(uploadedBy)
      paramIdx++
    }
    if (search) {
      conditions.push(
        `(title ILIKE $${paramIdx} OR "documentNumber" ILIKE $${paramIdx} OR "applicantName" ILIKE $${paramIdx} OR "applicantNik" ILIKE $${paramIdx})`
      )
      params.push(`%${search}%`)
      paramIdx++
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""

    params.push(limit, offset)

    const client = await pool.connect()
    try {
      const result = await client.query(
        `SELECT id, title, "documentNumber", category, year, date,
                "fileType", "fileSize", "fileUrl", "storagePath", "uploadedBy", status,
                "applicantName", "applicantNik", "rtRw",
                "verifiedBy", version, description, tags, "ocrSnippet",
                "storageLocation", "ocrConfidence", "createdAt", "updatedAt"
         FROM documents
         ${whereClause}
         ORDER BY "createdAt" DESC
         LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
        params
      )

      const countResult = await client.query(
        `SELECT COUNT(*) as total FROM documents ${whereClause}`,
        params.slice(0, -2)
      )

      return NextResponse.json({
        success: true,
        documents: result.rows,
        total: parseInt(countResult.rows[0].total, 10),
      })
    } finally {
      client.release()
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    )
  }
}

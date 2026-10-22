import { NextRequest, NextResponse } from "next/server"
import pool, { ensureSchema } from "@/lib/db"
import { generateEmbedding } from "@/lib/embedding"

export async function POST(req: NextRequest) {
  try {
    await ensureSchema()
    const body = await req.json()
    const { query, category, year, limit = 10, threshold = 0.3 } = body

    if (!query?.trim()) {
      return NextResponse.json(
        { success: false, error: "Query is required" },
        { status: 400 }
      )
    }

    if (query.trim().length < 2) {
      return NextResponse.json(
        { success: false, error: "Query too short - minimum 2 characters" },
        { status: 400 }
      )
    }

    const clampedLimit = Math.min(Math.max(parseInt(String(limit), 10) || 10, 1), 50)
    const clampedThreshold = Math.min(Math.max(parseFloat(String(threshold)) || 0.3, 0), 1)

    let embedding: number[]
    try {
      embedding = await generateEmbedding(query.trim())
    } catch (embErr) {
      const embMsg = embErr instanceof Error ? embErr.message : String(embErr)
      return NextResponse.json(
        { success: false, error: `Embedding generation failed: ${embMsg}` },
        { status: 502 }
      )
    }

    const vectorStr = `[${embedding.join(",")}]`

    const conditions: string[] = [
      `embedding IS NOT NULL AND 1 - (embedding <=> $1::vector) >= $2`,
    ]
    const params: unknown[] = [vectorStr, clampedThreshold]
    let paramIdx = 3

    if (category && category !== "all") {
      conditions.push(`category ILIKE $${paramIdx}`)
      params.push(`%${category}%`)
      paramIdx++
    }
    if (year && year !== "all") {
      conditions.push(`year = $${paramIdx}`)
      params.push(parseInt(String(year), 10))
      paramIdx++
    }

    params.push(clampedLimit)

    const whereClause = `WHERE ${conditions.join(" AND ")}`

    const client = await pool.connect()
    try {
      const result = await client.query(
        `SELECT
           id, title, "documentNumber", category, year, date,
           "fileType", "fileSize", "uploadedBy", status,
           "applicantName", "applicantNik", "rtRw",
           description, tags, "ocrSnippet", "storageLocation",
           "ocrConfidence", "createdAt",
           ROUND(CAST((1 - (embedding <=> $1::vector)) * 100 AS NUMERIC), 1) AS similarity_score
         FROM documents
         ${whereClause}
         ORDER BY embedding <=> $1::vector
         LIMIT $${paramIdx}`,
        params
      )

      const documents = result.rows.map((row) => ({
        id: row.id,
        title: row.title,
        documentNumber: row.documentNumber,
        category: row.category,
        year: row.year,
        date: row.date,
        fileType: row.fileType,
        fileSize: row.fileSize,
        uploadedBy: row.uploadedBy,
        status: row.status,
        applicantName: row.applicantName,
        applicantNik: row.applicantNik,
        rtRw: row.rtRw,
        description: row.description,
        tags: row.tags,
        ocrSnippet: row.ocrSnippet,
        storageLocation: row.storageLocation,
        ocrConfidence: row.ocrConfidence,
        createdAt: row.createdAt,
        similarityScore: parseFloat(row.similarity_score),
      }))

      return NextResponse.json({
        success: true,
        query,
        results: documents,
        count: documents.length,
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

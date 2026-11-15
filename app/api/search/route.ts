import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { generateEmbedding } from "@/lib/embedding"

type SearchRow = {
  id: string
  title: string
  documentNumber: string
  category: string
  year: number | null
  date: string
  fileType: string
  fileSize: string
  uploadedBy: string
  status: string
  applicantName: string
  applicantNik: string
  rtRw: string
  description: string
  tags: string[]
  ocrSnippet: string | null
  storageLocation: string
  ocrConfidence: number | null
  createdAt: Date
  similarity: number
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { query, category, year, limit = 10, threshold = 0.3 } = body

    if (!query?.trim()) return NextResponse.json({ success: false, error: "Query is required" }, { status: 400 })
    if (query.trim().length < 2) return NextResponse.json({ success: false, error: "Query too short - minimum 2 characters" }, { status: 400 })

    const clampedLimit = Math.min(Math.max(parseInt(String(limit), 10) || 10, 1), 50)
    const clampedThreshold = Math.min(Math.max(parseFloat(String(threshold)) || 0.3, 0), 1)

    let embedding: number[]
    try { embedding = await generateEmbedding(query.trim()) } catch (embErr) {
      const embMsg = embErr instanceof Error ? embErr.message : String(embErr)
      return NextResponse.json({ success: false, error: `Embedding generation failed: ${embMsg}` }, { status: 502 })
    }

    const vectorStr = `[${embedding.join(",")}]`

    // Build optional filter clauses — values sanitised above or cast to int
    const categoryClause =
      category && category !== "all"
        ? `AND LOWER(d.category) LIKE LOWER('%${(category as string).replace(/'/g, "''")}%')`
        : ""
    const yearClause =
      year && year !== "all"
        ? `AND d.year = ${parseInt(String(year), 10)}`
        : ""

    // pgvector cosine distance: <=> operator; similarity = 1 - distance
    // Column names mirror the @map(...) values from schema.prisma
    const sql = `
      SELECT
        d.id,
        d.title,
        d."documentNumber",
        d.category,
        d.year,
        d.date,
        d."fileType",
        d."fileSize",
        d."uploadedBy",
        d.status,
        d."applicantName",
        d."applicantNik",
        d."rtRw",
        d.description,
        d.tags,
        d."ocrSnippet",
        d."storageLocation",
        d."ocrConfidence",
        d."createdAt",
        (1 - (d.embedding <=> '${vectorStr}'::vector)) AS similarity
      FROM documents d
      WHERE d.embedding IS NOT NULL
        AND d."deletedAt" IS NULL
        AND (d.deletion_status = 'active' OR d.deletion_status IS NULL)
        ${categoryClause}
        ${yearClause}
        AND (1 - (d.embedding <=> '${vectorStr}'::vector)) >= ${clampedThreshold}
      ORDER BY d.embedding <=> '${vectorStr}'::vector
      LIMIT ${clampedLimit}
    `

    const rows = await prisma.$queryRawUnsafe<SearchRow[]>(sql)

    const results = rows.map((row) => ({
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
      similarityScore: typeof row.similarity === "number" ? row.similarity * 100 : parseFloat(String(row.similarity)) * 100,
    }))

    return NextResponse.json({ success: true, query, results, count: results.length })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { generateEmbeddingWithMeta } from "@/lib/embedding"
import { DEFAULT_OPENAI_EMBEDDING_MODEL } from "@/lib/embedding-config"
import { getArchiveEmbeddingStats } from "@/lib/embedding-reindex"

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

    if (!query?.trim()) {
      return NextResponse.json({ success: false, error: "Query is required" }, { status: 400 })
    }
    if (query.trim().length < 2) {
      return NextResponse.json({ success: false, error: "Query too short - minimum 2 characters" }, { status: 400 })
    }

    const clampedLimit = Math.min(Math.max(parseInt(String(limit), 10) || 10, 1), 50)
    const clampedThreshold = Math.min(Math.max(parseFloat(String(threshold)) || 0.3, 0), 1)

    let embResult
    try {
      embResult = await generateEmbeddingWithMeta(query.trim())
    } catch (embErr) {
      const embMsg = embErr instanceof Error ? embErr.message : String(embErr)
      return NextResponse.json({ success: false, error: `Embedding generation failed: ${embMsg}` }, { status: 502 })
    }

    const vectorStr = `[${embResult.embedding.join(",")}]`
    const activeDim = embResult.dimensions
    const activeModel = embResult.model

    const params: unknown[] = [
      vectorStr,
      activeDim,
      activeModel,
      DEFAULT_OPENAI_EMBEDDING_MODEL,
      clampedThreshold,
      clampedLimit,
    ]

    let paramIdx = params.length + 1
    let categoryClause = ""
    if (category && category !== "all") {
      categoryClause = `AND LOWER(d.category) LIKE LOWER($${paramIdx})`
      params.push(`%${String(category)}%`)
      paramIdx++
    }

    let yearClause = ""
    if (year && year !== "all") {
      const parsedYear = parseInt(String(year), 10)
      if (!Number.isNaN(parsedYear)) {
        yearClause = `AND d.year = $${paramIdx}`
        params.push(parsedYear)
        paramIdx++
      }
    }

    // pgvector cosine distance: <=> operator; similarity = 1 - distance
    // Filter and materialize matching embedding_dim/vector_dims rows first so <=> never touches mismatched dimensions.
    const sql = `
      WITH candidates AS MATERIALIZED (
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
          d.embedding
        FROM documents d
        WHERE d.embedding IS NOT NULL
          AND d.embedding_skipped = false
          AND d.embedding_dim = $2
          AND vector_dims(d.embedding) = $2
          AND (
            d.embedding_model = $3
            OR (d.embedding_model IS NULL AND $3 = $4)
          )
          AND d."deletedAt" IS NULL
          AND (d.deletion_status = 'active' OR d.deletion_status IS NULL)
          ${categoryClause}
          ${yearClause}
      )
      SELECT
        c.id,
        c.title,
        c."documentNumber",
        c.category,
        c.year,
        c.date,
        c."fileType",
        c."fileSize",
        c."uploadedBy",
        c.status,
        c."applicantName",
        c."applicantNik",
        c."rtRw",
        c.description,
        c.tags,
        c."ocrSnippet",
        c."storageLocation",
        c."ocrConfidence",
        c."createdAt",
        (1 - (c.embedding <=> $1::vector)) AS similarity
      FROM candidates c
      WHERE (1 - (c.embedding <=> $1::vector)) >= $5
      ORDER BY c.embedding <=> $1::vector
      LIMIT $6
    `

    const [rows, archiveStats] = await Promise.all([
      prisma.$queryRawUnsafe<SearchRow[]>(sql, ...params),
      getArchiveEmbeddingStats({
        provider: embResult.provider,
        model: activeModel,
        dimensions: activeDim,
      }),
    ])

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
      similarityScore:
        typeof row.similarity === "number"
          ? row.similarity * 100
          : parseFloat(String(row.similarity)) * 100,
    }))

    return NextResponse.json({
      success: true,
      query,
      results,
      count: results.length,
      activeModel,
      activeDim,
      outdatedCount: archiveStats.needsReembedCount,
      totalActiveDocs: archiveStats.totalActive,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

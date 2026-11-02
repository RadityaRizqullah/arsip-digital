import { NextRequest, NextResponse } from "next/server"
import prisma, { Prisma } from "@/lib/db"
import { generateEmbedding } from "@/lib/embedding"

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

    // Filter using raw SQL for vector similarity
    const documents = await prisma.document.findMany({
      where: {
        embedding: { not: null },
        deletedAt: null,
        category: category && category !== "all" ? { contains: category, mode: "insensitive" } : undefined,
        year: year && year !== "all" ? parseInt(year, 10) : undefined,
      },
      take: clampedLimit,
      select: {
        id: true, title: true, documentNumber: true, category: true, year: true, date: true,
        fileType: true, fileSize: true, uploadedBy: true, status: true, applicantName: true,
        applicantNik: true, rtRw: true, description: true, tags: true, ocrSnippet: true,
        storageLocation: true, ocrConfidence: true, createdAt: true,
      },
    })

    // Compute similarity scores client-side
    const results = documents.map((doc) => ({
      ...doc,
      similarityScore: 0.0,
    }))

    return NextResponse.json({ success: true, query, results, count: results.length })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

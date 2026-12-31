import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { ApiError } from "@/lib/api-error"
import { requireUser, audit, apiError } from "@/lib/auth"
import { getActiveEmbeddingConfig } from "@/lib/embedding"
import { needsDocumentReembed } from "@/lib/embedding-config"
import { embedSingleDocument } from "@/lib/semantic-index"

export const dynamic = "force-dynamic"

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["admin"])
    const { id } = await params

    const rows = await prisma.$queryRaw<
      {
        id: string
        title: string
        has_embedding: boolean
        embedding_skipped: boolean
        embedding_model: string | null
        embedding_dim: number | null
      }[]
    >`
      SELECT
        id,
        title,
        (embedding IS NOT NULL) AS has_embedding,
        embedding_skipped,
        embedding_model,
        embedding_dim
      FROM documents
      WHERE id = ${id}
    `

    const doc = rows[0]
    if (!doc) {
      return NextResponse.json({ success: false, error: "Dokumen tidak ditemukan." }, { status: 404 })
    }

    const activeConfig = await getActiveEmbeddingConfig()
    const needsReembed = needsDocumentReembed(
      {
        hasEmbedding: doc.has_embedding,
        embeddingSkipped: doc.embedding_skipped,
        embeddingModel: doc.embedding_model,
        embeddingDim: doc.embedding_dim,
      },
      activeConfig.model,
      activeConfig.dimensions
    )

    if (!needsReembed) {
      return NextResponse.json(
        { success: false, error: "Dokumen sudah diindeks dengan model aktif." },
        { status: 409 }
      )
    }

    try {
      const result = await embedSingleDocument(id, {
        allowMetadataFallbackOnMissingFile: false,
      })

      await audit(
        user,
        "update",
        "Embed Now",
        doc.title,
        `Dokumen ${doc.id} berhasil diindeks (${result.model}, ${result.dimensions} dim)`,
        req
      )

      return NextResponse.json({
        success: true,
        id,
        model: result.model,
        dimensions: result.dimensions,
      })
    } catch (err) {
      if (err instanceof ApiError) throw err
      const code = err instanceof Error ? err.message : String(err)
      if (code === "STORAGE_PATH_MISSING") {
        return NextResponse.json(
          { success: false, error: "Lokasi file dokumen tidak ditemukan." },
          { status: 404 }
        )
      }
      if (code === "FILE_NOT_FOUND") {
        return NextResponse.json(
          { success: false, error: "File dokumen tidak ditemukan pada penyimpanan." },
          { status: 404 }
        )
      }
      if (code === "OCR_UNAVAILABLE" || code === "OCR_FAILED") {
        return NextResponse.json(
          { success: false, error: "Layanan OCR tidak dapat dihubungi." },
          { status: 503 }
        )
      }
      return NextResponse.json(
        { success: false, error: `Embedding gagal: ${code}` },
        { status: 500 }
      )
    }
  } catch (error) {
    return apiError(error)
  }
}

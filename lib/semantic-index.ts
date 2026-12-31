/**
 * The semantic index: the only module that reads or writes documents.embedding.
 * It owns the Semantic Search toggle (ADR-0001) and the rule for which
 * embeddings match the active model (ADR-0002).
 */
import fs from "fs"
import prisma, { Prisma } from "@/lib/db"
import { ApiError } from "@/lib/api-error"
import { ACTIVE_DOCUMENT } from "@/lib/document-access"
import { extractText, OcrUnavailableError } from "@/lib/ocr-client"
import { isFeatureEnabled } from "@/lib/settings"
import { resolveStoredPath } from "@/lib/storage"
import {
  buildDocumentText,
  generateEmbeddingWithMeta,
  getActiveEmbeddingConfig,
  type EmbeddingResult,
} from "@/lib/embedding"
import {
  DEFAULT_OPENAI_EMBEDDING_MODEL,
  type EffectiveEmbeddingConfig,
} from "@/lib/embedding-config"

export interface ArchiveEmbeddingStats {
  totalActive: number
  indexedCurrent: number
  unembeddedCount: number
  outdatedModelCount: number
  needsReembedCount: number
  activeModel: string
  activeDim: number
  activeProvider: string
}

type ActiveModel = Pick<EffectiveEmbeddingConfig, "model" | "dimensions">

/** SQL twin of ACTIVE_DOCUMENT. */
export const ACTIVE = Prisma.sql`("deletedAt" IS NULL AND deletion_status = 'active')`

/**
 * SQL twin of needsDocumentReembed(), negated. Never NULL, so NOT is safe.
 * Rows without a model predate model tracking and used the default model.
 */
export const isCurrent = ({ model, dimensions }: ActiveModel) => Prisma.sql`(
  embedding IS NOT NULL
  AND embedding_skipped = false
  AND embedding_dim IS NOT DISTINCT FROM ${dimensions}
  AND COALESCE(embedding_model, ${DEFAULT_OPENAI_EMBEDDING_MODEL}) = ${model}
)`

type EmbeddableDocument = {
  title: string
  documentNumber: string
  category: string
  year: number
  date: string
  applicantName: string
  applicantNik: string
  rtRw?: string
  description: string
  tags: string[]
}

const documentText = (doc: EmbeddableDocument, ocrText: string | null) =>
  buildDocumentText({
    ...doc,
    year: String(doc.year),
    rtRw: doc.rtRw ?? "",
    tags: doc.tags.join(", "),
    ocrText: ocrText ?? undefined,
  })

/** Embedding for a document, or null when Semantic Search is off or the provider fails. */
export async function embedDocument(
  doc: EmbeddableDocument,
  ocrText: string | null
): Promise<EmbeddingResult | null> {
  if (!(await isFeatureEnabled("semantic_search_enabled"))) return null
  try {
    return await generateEmbeddingWithMeta(documentText(doc, ocrText))
  } catch (err) {
    console.warn("[semantic-index] Embedding failed, document left unindexed:", err)
    return null
  }
}

/** Store an embedding, or mark the document Embedding Skipped when it is null. */
export async function saveDocumentEmbedding(
  docId: string,
  result: Pick<EmbeddingResult, "embedding" | "model" | "dimensions"> | null,
  db: Prisma.TransactionClient = prisma
): Promise<void> {
  const vector = result ? `[${result.embedding.join(",")}]` : null
  await db.$executeRaw`
    UPDATE documents
    SET embedding = ${vector}::vector,
        embedding_model = ${result?.model ?? null},
        embedding_dim = ${result?.dimensions ?? null},
        embedding_skipped = ${result === null}
    WHERE id = ${docId}
  `
}

export async function getArchiveEmbeddingStats(
  configOverride?: Pick<EffectiveEmbeddingConfig, "model" | "dimensions" | "provider">
): Promise<ArchiveEmbeddingStats> {
  const config = configOverride ?? (await getActiveEmbeddingConfig())
  const [row] = await prisma.$queryRaw<{ total: number; current: number; unembedded: number }[]>`
    SELECT
      COUNT(*)::int AS total,
      (COUNT(*) FILTER (WHERE ${isCurrent(config)}))::int AS current,
      (COUNT(*) FILTER (WHERE embedding IS NULL OR embedding_skipped = true))::int AS unembedded
    FROM documents
    WHERE ${ACTIVE}
  `
  const needsReembedCount = row.total - row.current
  return {
    totalActive: row.total,
    indexedCurrent: row.current,
    unembeddedCount: row.unembedded,
    outdatedModelCount: needsReembedCount - row.unembedded,
    needsReembedCount,
    activeModel: config.model,
    activeDim: config.dimensions,
    activeProvider: config.provider,
  }
}

async function runOcrForStoredFile(storagePath: string): Promise<string> {
  const filePath = resolveStoredPath(storagePath)
  if (!fs.existsSync(filePath)) throw new Error("FILE_NOT_FOUND")
  try {
    return (await extractText(filePath)).text
  } catch (err) {
    if (err instanceof OcrUnavailableError) throw new Error("OCR_UNAVAILABLE")
    throw err
  }
}

const NOT_ACTIVE = "Dokumen tidak lagi aktif di arsip, sehingga tidak diindeks."

/** Embed Now: index one stored document, running OCR first when it has no text. */
export async function embedSingleDocument(
  docId: string,
  options: {
    allowMetadataFallbackOnMissingFile?: boolean
    configOverride?: EffectiveEmbeddingConfig
  } = {}
): Promise<{ id: string; model: string; dimensions: number }> {
  const doc = await prisma.document.findFirst({ where: { id: docId, ...ACTIVE_DOCUMENT } })
  if (!doc) throw new ApiError(409, NOT_ACTIVE)

  let text = (doc.ocrFullText ?? "").trim()
  let ranOcr = false

  if (!text) {
    if (doc.storagePath) {
      try {
        text = await runOcrForStoredFile(doc.storagePath)
        ranOcr = true
      } catch (err) {
        const isMissingFile = err instanceof Error && err.message === "FILE_NOT_FOUND"
        if (!options.allowMetadataFallbackOnMissingFile || !isMissingFile) throw err
      }
    } else if (!options.allowMetadataFallbackOnMissingFile) {
      throw new Error("STORAGE_PATH_MISSING")
    }
  }

  const result = await generateEmbeddingWithMeta(documentText(doc, text), options.configOverride)

  await prisma.$transaction(async (tx) => {
    // OCR and embedding are slow: a deletion approved meanwhile must not get its content back.
    const active = await tx.$queryRaw<unknown[]>`SELECT id FROM documents WHERE id = ${docId} AND ${ACTIVE} FOR UPDATE`
    if (active.length === 0) throw new ApiError(409, NOT_ACTIVE)
    if (ranOcr) {
      await tx.document.update({
        where: { id: docId },
        data: { ocrFullText: text || null, ocrSnippet: text.slice(0, 500).trim() || null },
      })
    }
    await saveDocumentEmbedding(docId, result, tx)
  })

  return { id: docId, model: result.model, dimensions: result.dimensions }
}

type SearchRow = {
  id: string
  title: string
  documentNumber: string
  category: string
  year: number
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
  ocrConfidence: number
  createdAt: Date
  similarity: number
}

export async function searchArchive(
  query: string,
  filter: { category?: string; year?: number; limit: number; threshold: number }
) {
  if (!(await isFeatureEnabled("semantic_search_enabled"))) {
    throw new ApiError(403, "Semantic Search sedang dinonaktifkan oleh admin.")
  }

  let active: EmbeddingResult
  try {
    active = await generateEmbeddingWithMeta(query)
  } catch (err) {
    throw new ApiError(502, `Embedding generation failed: ${err instanceof Error ? err.message : String(err)}`)
  }

  const vector = `[${active.embedding.join(",")}]`
  const byCategory = filter.category
    ? Prisma.sql`AND LOWER(category) LIKE LOWER(${`%${filter.category}%`})`
    : Prisma.empty
  const byYear = filter.year !== undefined ? Prisma.sql`AND year = ${filter.year}` : Prisma.empty

  // Materialize matching-dimension rows first so <=> never touches a mismatched vector.
  const [rows, stats] = await Promise.all([
    prisma.$queryRaw<SearchRow[]>`
      WITH candidates AS MATERIALIZED (
        SELECT * FROM documents
        WHERE ${isCurrent(active)}
          AND vector_dims(embedding) = ${active.dimensions}
          AND ${ACTIVE}
          ${byCategory}
          ${byYear}
      ), scored AS (
        SELECT
          id, title, "documentNumber", category, year, date, "fileType", "fileSize",
          "uploadedBy", status, "applicantName", "applicantNik", "rtRw", description, tags,
          "ocrSnippet", "storageLocation", "ocrConfidence", "createdAt",
          1 - (embedding <=> ${vector}::vector) AS similarity
        FROM candidates
      )
      SELECT * FROM scored
      WHERE similarity >= ${filter.threshold}
      ORDER BY similarity DESC
      LIMIT ${filter.limit}
    `,
    getArchiveEmbeddingStats(active),
  ])

  return {
    results: rows.map(({ similarity, ...row }) => ({ ...row, similarityScore: Number(similarity) * 100 })),
    activeModel: active.model,
    activeDim: active.dimensions,
    outdatedCount: stats.needsReembedCount,
    totalActiveDocs: stats.totalActive,
  }
}

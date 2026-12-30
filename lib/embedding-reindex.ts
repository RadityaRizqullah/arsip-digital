import fs from "fs"
import path from "path"
import prisma from "@/lib/db"
import { absFromRel } from "@/lib/storage"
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

const getOcrServiceUrl = () =>
  (process.env.OCR_SERVICE_URL ?? "http://127.0.0.1:8765").replace(/\/+$/, "")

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

declare global {
  // eslint-disable-next-line no-var
  var __arsipReindexActiveJobId: string | undefined
  // eslint-disable-next-line no-var
  var __arsipReindexCancelRequested: boolean | undefined
  // eslint-disable-next-line no-var
  var __arsipReindexStarting: boolean | undefined
}

export async function saveDocumentEmbedding(
  docId: string,
  result: Pick<EmbeddingResult, "embedding" | "model" | "dimensions">
): Promise<void> {
  const vectorStr = `[${result.embedding.join(",")}]`
  await prisma.$executeRaw`
    UPDATE documents
    SET embedding = ${vectorStr}::vector,
        embedding_model = ${result.model},
        embedding_dim = ${result.dimensions},
        embedding_skipped = false
    WHERE id = ${docId}
  `
}

export async function clearDocumentEmbedding(docId: string, skipped: boolean): Promise<void> {
  await prisma.$executeRaw`
    UPDATE documents
    SET embedding = NULL,
        embedding_model = NULL,
        embedding_dim = NULL,
        embedding_skipped = ${skipped}
    WHERE id = ${docId}
  `
}

export async function getArchiveEmbeddingStats(
  configOverride?: Pick<EffectiveEmbeddingConfig, "model" | "dimensions" | "provider">
): Promise<ArchiveEmbeddingStats> {
  const config = configOverride ?? (await getActiveEmbeddingConfig())
  const rows = await prisma.$queryRaw<
    {
      total_active: bigint
      indexed_current: bigint
      unembedded_count: bigint
      outdated_model_count: bigint
    }[]
  >`
    SELECT
      COUNT(*) AS total_active,
      COUNT(*) FILTER (
        WHERE embedding IS NOT NULL
          AND embedding_skipped = false
          AND embedding_dim = ${config.dimensions}
          AND (
            embedding_model = ${config.model}
            OR (embedding_model IS NULL AND ${config.model} = ${DEFAULT_OPENAI_EMBEDDING_MODEL})
          )
      ) AS indexed_current,
      COUNT(*) FILTER (
        WHERE embedding IS NULL OR embedding_skipped = true
      ) AS unembedded_count,
      COUNT(*) FILTER (
        WHERE embedding IS NOT NULL
          AND embedding_skipped = false
          AND (
            embedding_dim IS DISTINCT FROM ${config.dimensions}
            OR (embedding_model IS NOT NULL AND embedding_model <> ${config.model})
            OR (embedding_model IS NULL AND ${config.model} <> ${DEFAULT_OPENAI_EMBEDDING_MODEL})
          )
      ) AS outdated_model_count
    FROM documents
    WHERE "deletedAt" IS NULL
      AND (deletion_status = 'active' OR deletion_status IS NULL)
  `

  const row = rows[0]
  const totalActive = Number(row?.total_active ?? 0)
  const indexedCurrent = Number(row?.indexed_current ?? 0)
  const unembeddedCount = Number(row?.unembedded_count ?? 0)
  const outdatedModelCount = Number(row?.outdated_model_count ?? 0)

  return {
    totalActive,
    indexedCurrent,
    unembeddedCount,
    outdatedModelCount,
    needsReembedCount: Math.max(0, totalActive - indexedCurrent),
    activeModel: config.model,
    activeDim: config.dimensions,
    activeProvider: config.provider,
  }
}

async function runOcrForStoredFile(storagePath: string): Promise<string> {
  const filePath =
    storagePath.includes("/") || storagePath.includes("\\")
      ? absFromRel(storagePath)
      : path.join(process.cwd(), "uploads", storagePath)

  if (!fs.existsSync(filePath)) {
    throw new Error("FILE_NOT_FOUND")
  }

  const fileBuffer = fs.readFileSync(filePath)
  const blob = new Blob([fileBuffer])
  const ocrForm = new FormData()
  ocrForm.append("file", blob, path.basename(filePath))

  let ocrRes: Response
  try {
    ocrRes = await fetch(`${getOcrServiceUrl()}/extract`, {
      method: "POST",
      body: ocrForm,
      signal: AbortSignal.timeout(120_000),
    })
  } catch {
    throw new Error("OCR_UNAVAILABLE")
  }

  if (!ocrRes.ok) {
    throw new Error("OCR_UNAVAILABLE")
  }

  const ocrData = (await ocrRes.json()) as { success?: boolean; text?: string; error?: string }
  if (!ocrData.success) {
    throw new Error(ocrData.error ?? "OCR_FAILED")
  }

  return ocrData.text ?? ""
}

export async function embedSingleDocument(
  docId: string,
  options: {
    allowMetadataFallbackOnMissingFile?: boolean
    configOverride?: EffectiveEmbeddingConfig
  } = {}
): Promise<{ id: string; model: string; dimensions: number }> {
  const doc = await prisma.document.findUnique({ where: { id: docId } })
  if (!doc) {
    throw new Error("DOC_NOT_FOUND")
  }

  let extractedText = (doc.ocrFullText ?? "").trim()
  let ranOcr = false

  if (!extractedText) {
    if (doc.storagePath) {
      try {
        extractedText = await runOcrForStoredFile(doc.storagePath)
        ranOcr = true
      } catch (err) {
        const isMissingFile = err instanceof Error && err.message === "FILE_NOT_FOUND"
        if (!options.allowMetadataFallbackOnMissingFile || !isMissingFile) {
          throw err
        }
      }
    } else if (!options.allowMetadataFallbackOnMissingFile) {
      throw new Error("STORAGE_PATH_MISSING")
    }
  }

  const textToEmbed = buildDocumentText({
    title: doc.title,
    documentNumber: doc.documentNumber ?? "",
    category: doc.category,
    year: String(doc.year),
    date: doc.date ?? "",
    applicantName: doc.applicantName ?? "",
    applicantNik: doc.applicantNik ?? "",
    rtRw: doc.rtRw ?? "",
    description: doc.description ?? "",
    tags: Array.isArray(doc.tags) ? doc.tags.join(", ") : String(doc.tags ?? ""),
    ocrText: extractedText,
  })

  if (!textToEmbed.trim()) {
    throw new Error("EMPTY_DOCUMENT_TEXT")
  }

  const result = await generateEmbeddingWithMeta(textToEmbed, options.configOverride)

  await prisma.$transaction(async (tx) => {
    if (ranOcr) {
      const ocrSnippet = extractedText.slice(0, 500).trim() || null
      const ocrFullText = extractedText || null
      await tx.document.update({
        where: { id: docId },
        data: {
          ocrFullText,
          ocrSnippet,
          embeddingSkipped: false,
          embeddingModel: result.model,
          embeddingDim: result.dimensions,
        },
      })
    } else {
      await tx.document.update({
        where: { id: docId },
        data: {
          embeddingSkipped: false,
          embeddingModel: result.model,
          embeddingDim: result.dimensions,
        },
      })
    }

    const vectorStr = `[${result.embedding.join(",")}]`
    await tx.$executeRaw`
      UPDATE documents
      SET embedding = ${vectorStr}::vector
      WHERE id = ${docId}
    `
  })

  return { id: docId, model: result.model, dimensions: result.dimensions }
}

async function runBulkReindexJob(
  jobId: string,
  lockedConfig: EffectiveEmbeddingConfig,
  documentIds?: string[]
) {
  globalThis.__arsipReindexActiveJobId = jobId
  globalThis.__arsipReindexCancelRequested = false
  const targetModel = lockedConfig.model
  const targetDim = lockedConfig.dimensions

  try {
    await prisma.embeddingReindexJob.update({
      where: { id: jobId },
      data: { status: "running" },
    })

    const hasIdFilter = Array.isArray(documentIds) && documentIds.length > 0
    const filterIds = hasIdFilter ? documentIds : []
    const docs = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id
      FROM documents
      WHERE (${!hasIdFilter} OR id = ANY(${filterIds}::text[]))
        AND "deletedAt" IS NULL
        AND (deletion_status = 'active' OR deletion_status IS NULL)
        AND (
          embedding IS NULL
          OR embedding_skipped = true
          OR embedding_dim IS DISTINCT FROM ${targetDim}
          OR (embedding_model IS NOT NULL AND embedding_model <> ${targetModel})
          OR (embedding_model IS NULL AND ${targetModel} <> ${DEFAULT_OPENAI_EMBEDDING_MODEL})
        )
      ORDER BY "createdAt" ASC
    `

    await prisma.embeddingReindexJob.update({
      where: { id: jobId },
      data: { totalDocs: docs.length },
    })

    let processed = 0
    let succeeded = 0
    let failed = 0
    let lastError: string | null = null

    for (const { id } of docs) {
      if (globalThis.__arsipReindexCancelRequested) {
        await prisma.embeddingReindexJob.update({
          where: { id: jobId },
          data: {
            status: "cancelled",
            processedDocs: processed,
            succeededDocs: succeeded,
            failedDocs: failed,
            lastError,
            finishedAt: new Date(),
          },
        })
        return
      }

      try {
        await embedSingleDocument(id, {
          allowMetadataFallbackOnMissingFile: true,
          configOverride: lockedConfig,
        })
        succeeded++
      } catch (err) {
        failed++
        lastError = err instanceof Error ? err.message : String(err)
        console.error(`[reindex ${jobId}] Failed doc ${id}:`, lastError)
      }

      processed++
      await prisma.embeddingReindexJob.update({
        where: { id: jobId },
        data: {
          processedDocs: processed,
          succeededDocs: succeeded,
          failedDocs: failed,
          lastError,
        },
      })
    }

    await prisma.embeddingReindexJob.update({
      where: { id: jobId },
      data: {
        status: "completed",
        processedDocs: processed,
        succeededDocs: succeeded,
        failedDocs: failed,
        lastError,
        finishedAt: new Date(),
      },
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error(`[reindex ${jobId}] Fatal error:`, msg)
    await prisma.embeddingReindexJob
      .update({
        where: { id: jobId },
        data: { status: "failed", lastError: msg, finishedAt: new Date() },
      })
      .catch(() => {})
  } finally {
    if (globalThis.__arsipReindexActiveJobId === jobId) {
      globalThis.__arsipReindexActiveJobId = undefined
    }
    globalThis.__arsipReindexCancelRequested = false
  }
}

export async function getLatestReindexJob() {
  const latest = await prisma.embeddingReindexJob.findFirst({
    orderBy: { startedAt: "desc" },
  })
  if (!latest) return null

  // Recover gracefully if the server process restarted mid-run
  if (
    (latest.status === "queued" || latest.status === "running") &&
    globalThis.__arsipReindexActiveJobId !== latest.id
  ) {
    return prisma.embeddingReindexJob.update({
      where: { id: latest.id },
      data: {
        status: "failed",
        lastError: "Proses terhenti karena server dimulai ulang. Silakan jalankan ulang untuk melanjutkan sisa dokumen.",
        finishedAt: new Date(),
      },
    })
  }

  return latest
}

export async function startBulkReindexJob(
  triggeredBy: string,
  options: { documentIds?: string[] } = {}
) {
  if (globalThis.__arsipReindexStarting || globalThis.__arsipReindexActiveJobId) {
    throw new Error("REINDEX_ALREADY_RUNNING")
  }
  globalThis.__arsipReindexStarting = true

  try {
    const existing = await getLatestReindexJob()
    if (existing && (existing.status === "queued" || existing.status === "running")) {
      throw new Error("REINDEX_ALREADY_RUNNING")
    }

    const config = await getActiveEmbeddingConfig()

    // Verify the active embedding provider works before kicking off the batch
    const probe = await generateEmbeddingWithMeta("uji koneksi re-embedding arsip", config)
    const actualDim = probe.dimensions

    if (actualDim !== config.dimensions) {
      await prisma.setting.upsert({
        where: { key: "embedding_dimensions" },
        create: { key: "embedding_dimensions", value: String(actualDim) },
        update: { value: String(actualDim), updatedAt: new Date() },
      })
    }

    const lockedConfig: EffectiveEmbeddingConfig = {
      ...config,
      provider: probe.provider,
      model: probe.model,
      localModel: probe.provider === "local" ? probe.model : config.localModel,
      dimensions: actualDim,
    }
    const stats = await getArchiveEmbeddingStats(lockedConfig)

    const initialTotal = options.documentIds?.length ?? stats.needsReembedCount
    const job = await prisma.embeddingReindexJob.create({
      data: {
        status: "queued",
        targetModel: lockedConfig.model,
        targetDim: actualDim,
        totalDocs: initialTotal,
        triggeredBy,
      },
    })

    // Mark active before yielding to setImmediate so concurrent polls/starts cannot race
    globalThis.__arsipReindexActiveJobId = job.id
    globalThis.__arsipReindexCancelRequested = false

    setImmediate(() => {
      void runBulkReindexJob(job.id, lockedConfig, options.documentIds)
    })

    return job
  } finally {
    globalThis.__arsipReindexStarting = false
  }
}

export async function cancelBulkReindexJob(): Promise<boolean> {
  const latest = await getLatestReindexJob()
  if (!latest || (latest.status !== "queued" && latest.status !== "running")) {
    return false
  }
  globalThis.__arsipReindexCancelRequested = true
  return true
}

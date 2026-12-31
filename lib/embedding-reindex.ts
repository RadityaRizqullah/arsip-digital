import prisma from "@/lib/db"
import { generateEmbeddingWithMeta, getActiveEmbeddingConfig } from "@/lib/embedding"
import type { EffectiveEmbeddingConfig } from "@/lib/embedding-config"
import {
  ACTIVE,
  embedSingleDocument,
  getArchiveEmbeddingStats,
  isCurrent,
} from "@/lib/semantic-index"

declare global {
  // eslint-disable-next-line no-var
  var __arsipReindexActiveJobId: string | undefined
  // eslint-disable-next-line no-var
  var __arsipReindexCancelRequested: boolean | undefined
  // eslint-disable-next-line no-var
  var __arsipReindexStarting: boolean | undefined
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
        AND ${ACTIVE}
        AND NOT ${isCurrent({ model: targetModel, dimensions: targetDim })}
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

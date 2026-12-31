/**
 * Upload Job: everything between choosing a file and archiving it. The job row
 * is the wizard's only memory, so closing the browser loses nothing.
 */
import fs from "fs"
import path from "path"
import prisma, { Prisma } from "@/lib/db"
import { ApiError } from "@/lib/api-error"
import type { CurrentUser } from "@/lib/auth"
import { fileTypeOf, formatFileSize, isAcceptedFile, MAX_UPLOAD_BYTES } from "@/lib/file-types"
import { suggestDocumentMetadata } from "@/lib/llm"
import { extractText } from "@/lib/ocr-client"
import { isFeatureEnabled, storageLimitBytes } from "@/lib/settings"
import { absFromRel, extOf, relTempPath, removeUploadJobFile, resolveStoredPath, storageUsedBytes } from "@/lib/storage"

const ABANDONED_AFTER_MS = 7 * 24 * 60 * 60 * 1000
/** Longer than OCR or AI Suggest can take with their timeouts and retries. */
const INTERRUPTED_AFTER_MS = 10 * 60 * 1000
const PROCESSING = ["queued", "processing_ocr", "processing_ai"]

const DRAFT_FIELDS = [
  "title",
  "documentNumber",
  "category",
  "classificationCode",
  "year",
  "date",
  "applicantName",
  "applicantNik",
  "description",
  "storageLocation",
  "tags",
]

export async function createUploadJob(user: CurrentUser, name: string, bytes: Buffer) {
  if (!isAcceptedFile(name)) {
    throw new ApiError(400, "Tipe file tidak didukung. Gunakan PDF, DOCX, XLSX, JPG, PNG, atau format gambar lainnya.")
  }
  if (bytes.length > MAX_UPLOAD_BYTES) throw new ApiError(400, "Ukuran file melebihi batas 30MB.")

  const id = crypto.randomUUID()
  const filePath = relTempPath(id, extOf(name))
  const absPath = absFromRel(filePath)
  fs.mkdirSync(path.dirname(absPath), { recursive: true })
  try {
    fs.writeFileSync(absPath, bytes)
    // Counted after writing, so uploads at the same moment see each other's file.
    if ((await storageUsedBytes()) > (await storageLimitBytes())) {
      throw new ApiError(507, "Penyimpanan arsip penuh, dokumen baru tidak dapat diunggah. Hubungi Admin untuk menambah batas penyimpanan.")
    }
    return await prisma.documentUploadJob.create({
      data: {
        id,
        userId: user.id,
        filePath,
        originalName: name,
        fileType: fileTypeOf(name),
        fileSize: formatFileSize(bytes.length),
      },
    })
  } catch (err) {
    removeUploadJobFile(filePath)
    throw err
  }
}

/** Someone else's job looks the same as a job that does not exist. */
export async function getUploadJob(user: CurrentUser, id: string) {
  const job = await prisma.documentUploadJob.findUnique({ where: { id } })
  if (!job || job.userId !== user.id) throw new ApiError(404, "Job not found")

  // Processing lives in the server process, so a restart leaves the job behind. Failed jobs can be retried.
  const cutoff = new Date(Date.now() - INTERRUPTED_AFTER_MS)
  if (!PROCESSING.includes(job.status) || job.updatedAt >= cutoff) return job
  await prisma.documentUploadJob.updateMany({
    where: { id, status: { in: PROCESSING }, updatedAt: { lt: cutoff } },
    data: { status: "failed", errorMessage: "Pemrosesan terhenti sebelum selesai. Silakan coba lagi." },
  })
  return prisma.documentUploadJob.findUniqueOrThrow({ where: { id } })
}

export function listOpenUploadJobs(user: CurrentUser, limit: number) {
  return prisma.documentUploadJob.findMany({
    where: { userId: user.id, status: { notIn: ["completed", "failed"] } },
    orderBy: { updatedAt: "desc" },
    take: limit,
  })
}

/** Remember the wizard step and the metadata typed so far. */
export async function saveUploadJobDraft(user: CurrentUser, id: string, body: Record<string, unknown>) {
  await getUploadJob(user, id)

  const data: Prisma.DocumentUploadJobUpdateManyMutationInput = {}
  if (Number.isInteger(body.currentStep)) data.currentStep = body.currentStep as number
  if (body.finalMetadata && typeof body.finalMetadata === "object") {
    const draft = body.finalMetadata as Record<string, unknown>
    data.finalMetadata = Object.fromEntries(
      DRAFT_FIELDS.filter((field) => typeof draft[field] === "string").map((field) => [field, draft[field] as string])
    )
  }
  if (Object.keys(data).length === 0) throw new ApiError(400, "No valid fields to update.")

  // A late autosave must not overwrite the job of a document that is already archived.
  const { count } = await prisma.documentUploadJob.updateMany({ where: { id, status: { not: "completed" } }, data })
  if (count === 0) throw new ApiError(409, "Dokumen ini sudah diarsipkan.")
  return getUploadJob(user, id)
}

/** Start OCR and AI Suggest in the background, or retry them after a failure. Safe to call twice. */
export async function processUploadJob(user: CurrentUser, id: string): Promise<{ status: string; started: boolean }> {
  await getUploadJob(user, id)
  const { count } = await prisma.documentUploadJob.updateMany({
    where: { id, status: { in: ["uploaded", "queued", "failed"] } },
    data: { status: "queued", progress: 5, errorMessage: null },
  })
  if (count === 0) return { status: (await getUploadJob(user, id)).status, started: false }

  setImmediate(() => {
    runProcessing(id).catch(async (err) => {
      console.error(`[job ${id}] Unhandled error while processing:`, err)
      await updateJob(id, { status: "failed", errorMessage: String(err) }).catch(() => {})
    })
  })
  return { status: "queued", started: true }
}

/** updateMany, because the user may cancel or archive the job while it is being processed. */
const updateJob = (id: string, data: Prisma.DocumentUploadJobUpdateManyMutationInput) =>
  prisma.documentUploadJob.updateMany({ where: { id, status: { not: "completed" } }, data })

async function runProcessing(id: string): Promise<void> {
  // Claim the job so that two requests never process it at the same time.
  const claimed = await prisma.documentUploadJob.updateMany({
    where: { id, status: "queued" },
    data: { status: "processing_ocr", progress: 10 },
  })
  if (claimed.count === 0) return
  const job = await prisma.documentUploadJob.findUnique({ where: { id } })
  if (!job) return

  const [semanticEnabled, aiEnabled] = await Promise.all([
    isFeatureEnabled("semantic_search_enabled"),
    isFeatureEnabled("ai_suggest_enabled"),
  ])
  if (!semanticEnabled && !aiEnabled) {
    // Nothing would use the OCR text (ADR-0001).
    await updateJob(id, { status: "awaiting_review", progress: 100, currentStep: 4, extractedText: "" })
    return
  }

  let text: string
  try {
    const file = resolveStoredPath(job.filePath)
    if (!fs.existsSync(file)) throw new Error("Uploaded file not found on disk.")
    const ocr = await extractText(file, job.originalName || undefined)
    text = ocr.text
    await updateJob(id, {
      status: "processing_ai",
      progress: 60,
      extractedText: text,
      ocrEngine: ocr.engine,
      ocrConfidence: ocr.confidence,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error(`[job ${id}] OCR failed:`, message)
    await updateJob(id, { status: "failed", progress: 100, errorMessage: `OCR Error: ${message}` })
    return
  }

  try {
    const suggestion = aiEnabled && text.trim().length >= 20 ? await suggestDocumentMetadata(text.trim()) : null
    await updateJob(id, {
      status: "awaiting_review",
      progress: 100,
      currentStep: aiEnabled ? 3 : 4,
      suggestedMetadata: suggestion ? { ...suggestion } : undefined,
    })
  } catch (err) {
    // The user can still fill in the form by hand.
    const message = err instanceof Error ? err.message : String(err)
    console.error(`[job ${id}] AI suggest failed:`, message)
    await updateJob(id, {
      status: "awaiting_review",
      progress: 100,
      currentStep: 4,
      errorMessage: `AI Suggest Error: ${message}`,
    })
  }
}

export async function cancelUploadJob(user: CurrentUser, id: string) {
  const job = await getUploadJob(user, id)
  const { count } = await prisma.documentUploadJob.deleteMany({ where: { id, status: { not: "completed" } } })
  if (count === 0) throw new ApiError(409, "Cannot cancel a completed job.")
  removeUploadJobFile(job.filePath)
}

/** Remove jobs nobody has touched for 7 days, with their files. */
export async function cleanupAbandonedUploadJobs() {
  const abandoned: Prisma.DocumentUploadJobWhereInput = {
    status: { not: "completed" },
    updatedAt: { lt: new Date(Date.now() - ABANDONED_AFTER_MS) },
  }
  const jobs = await prisma.documentUploadJob.findMany({ where: abandoned, select: { id: true, filePath: true } })

  let cleaned = 0
  for (const job of jobs) {
    // Check again: the owner may have come back since the list was read.
    const { count } = await prisma.documentUploadJob.deleteMany({ where: { ...abandoned, id: job.id } })
    if (count === 0) continue
    removeUploadJobFile(job.filePath)
    cleaned++
  }
  return { cleaned, total: jobs.length }
}

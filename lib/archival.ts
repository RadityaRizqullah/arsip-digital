/**
 * Archival: the only place that creates a Document or changes its metadata.
 * It keeps the file, the record, the Upload Job and the embedding in step.
 */
import fs from "fs"
import path from "path"
import prisma, { Prisma } from "@/lib/db"
import { ApiError } from "@/lib/api-error"
import { audit, type CurrentUser } from "@/lib/auth"
import { fileTypeOf, isImageFile } from "@/lib/file-types"
import { renderThumbnail } from "@/lib/ocr-client"
import { embedDocument, saveDocumentEmbedding } from "@/lib/semantic-index"
import {
  absDocsPath,
  absFromRel,
  extOf,
  moveFile,
  relDocsPath,
  removeUploadJobFile,
  resolveStoredPath,
  rmDir,
  storageUrl,
} from "@/lib/storage"

const TEXT_FIELDS = [
  "title",
  "documentNumber",
  "category",
  "classificationCode",
  "date",
  "applicantName",
  "applicantNik",
  "description",
  "storageLocation",
] as const

type Metadata = Record<(typeof TEXT_FIELDS)[number], string> & { year: number; tags: string[] }

const toText = (value: unknown) =>
  typeof value === "string" || typeof value === "number" ? String(value).trim() : ""

/** Only the fields present in the body; a field sent empty is cleared. */
function readMetadata(body: Record<string, unknown>): Partial<Metadata> {
  const metadata: Partial<Metadata> = {}
  for (const field of TEXT_FIELDS) {
    if (body[field] !== undefined) metadata[field] = toText(body[field])
  }
  if (body.tags !== undefined) {
    metadata.tags = String(body.tags ?? "").split(",").map((tag) => tag.trim()).filter(Boolean)
  }
  if (metadata.title === "" || metadata.category === "" || (body.year !== undefined && !toText(body.year))) {
    throw new ApiError(400, "title, category, dan year wajib diisi.")
  }
  if (body.year !== undefined) {
    if (!/^\d{4}$/.test(toText(body.year))) throw new ApiError(400, "Tahun dokumen harus berupa empat angka.")
    metadata.year = Number(toText(body.year))
  }
  return metadata
}

function readNewMetadata(body: Record<string, unknown>): Metadata {
  const { title, category, year, ...rest } = readMetadata(body)
  if (!title || !category || year === undefined) throw new ApiError(400, "title, category, dan year wajib diisi.")
  return {
    documentNumber: "",
    classificationCode: "",
    date: "",
    applicantName: "",
    applicantNik: "",
    description: "",
    storageLocation: "",
    tags: [],
    ...rest,
    title,
    category,
    year,
  }
}

const ocrFields = (text: string) => ({
  ocrFullText: text || null,
  ocrSnippet: text.slice(0, 500).trim() || null,
})

/** Record without a file. A file can only enter the Archive through an Upload Job. */
export async function archiveMetadataOnly(user: CurrentUser, body: Record<string, unknown>, req?: Request) {
  const metadata = readNewMetadata(body)
  const ocrText = toText(body.ocrFullText)
  const embedding = await embedDocument(metadata, ocrText)

  const document = await prisma.$transaction(async (tx) => {
    const created = await tx.document.create({
      data: {
        ...metadata,
        ...ocrFields(ocrText),
        uploadedBy: user.name,
        uploadedById: user.id,
        status: "archived",
      },
      select: { id: true, createdAt: true },
    })
    await saveDocumentEmbedding(created.id, embedding, tx)
    return created
  })

  await audit(user, "upload", "Unggah Arsip Digital", metadata.title, "Dokumen dan metadata berhasil diarsipkan", req)
  return document
}

type ArchivedJob = { id: string | null; createdAt?: Date; alreadyConfirmed?: true }

/** Turn a reviewed Upload Job into an archived Document. Confirming twice returns the same Document. */
export async function archiveUploadJob(
  user: CurrentUser,
  jobId: string,
  body: Record<string, unknown>,
  req?: Request
): Promise<ArchivedJob> {
  const job = await prisma.documentUploadJob.findUnique({ where: { id: jobId } })
  if (!job || job.userId !== user.id) throw new ApiError(404, "Job not found")

  const alreadyConfirmed = (finalMetadata: Prisma.JsonValue): ArchivedJob => ({
    id: ((finalMetadata as { documentId?: string } | null)?.documentId) ?? null,
    alreadyConfirmed: true,
  })
  if (job.status === "completed") return alreadyConfirmed(job.finalMetadata)
  if (!["awaiting_review", "uploaded", "failed"].includes(job.status)) {
    throw new ApiError(409, `Cannot confirm a job with status "${job.status}". Wait for processing to finish.`)
  }

  const metadata = readNewMetadata(body)
  const ocrText = toText(body.ocrFullText) || (job.extractedText ?? "")

  const tempFile = resolveStoredPath(job.filePath)
  if (!fs.existsSync(tempFile)) {
    throw new ApiError(404, "Source file not found on disk. The upload may have expired.")
  }

  const docId = crypto.randomUUID()
  const ext = extOf(tempFile)
  const storagePath = relDocsPath(docId, ext)
  const archivedFile = absDocsPath(docId, ext)
  const fileUrl = storageUrl(storagePath)
  const fileType = job.fileType || fileTypeOf(tempFile)

  // Slow network call: keep it outside the transaction.
  const embedding = await embedDocument(metadata, ocrText)

  let fileMoved = false
  let result: ArchivedJob
  try {
    result = await prisma.$transaction(async (tx): Promise<ArchivedJob> => {
      await tx.$queryRaw`SELECT id FROM document_upload_jobs WHERE id = ${jobId} FOR UPDATE`
      const current = await tx.documentUploadJob.findUnique({ where: { id: jobId } })
      if (!current) throw new ApiError(404, "Job not found")
      if (current.status === "completed") return alreadyConfirmed(current.finalMetadata)

      const document = await tx.document.create({
        data: {
          ...metadata,
          ...ocrFields(ocrText),
          id: docId,
          fileType,
          fileSize: job.fileSize || "0 KB",
          fileUrl,
          storagePath,
          thumbnailUrl: isImageFile(tempFile) ? fileUrl : null,
          ocrConfidence: current.ocrConfidence,
          uploadedBy: user.name,
          uploadedById: user.id,
          status: "archived",
        },
        select: { id: true, createdAt: true },
      })
      await saveDocumentEmbedding(docId, embedding, tx)
      await tx.documentUploadJob.update({
        where: { id: jobId },
        data: { status: "completed", filePath: storagePath, finalMetadata: { ...metadata, documentId: docId } },
      })

      moveFile(tempFile, archivedFile)
      fileMoved = true
      return document
    })
  } catch (err) {
    if (fileMoved) {
      try {
        moveFile(archivedFile, tempFile)
      } catch (undoErr) {
        console.error(`[archival] File of job ${jobId} is stranded at ${archivedFile}:`, undoErr)
      }
    } else {
      rmDir(path.dirname(archivedFile)) // a half-finished move can leave a copy
    }
    if (err instanceof ApiError) throw err
    console.error(`[archival] Could not archive job ${jobId}:`, err)
    throw new ApiError(500, "Gagal menyimpan dokumen ke arsip. Silakan coba lagi.")
  }
  if (result.alreadyConfirmed) return result

  removeUploadJobFile(job.filePath)
  if (fileType === "PDF") setImmediate(() => void addPdfThumbnail(docId, archivedFile))
  await audit(user, "upload", "Unggah Arsip Digital", metadata.title, "Dokumen berhasil dikonfirmasi dan diarsipkan", req)
  return result
}

/** Nice to have: a document without a thumbnail still works. */
async function addPdfThumbnail(docId: string, file: string) {
  try {
    const jpeg = await renderThumbnail(file)
    if (!jpeg) return
    const relPath = `documents/${docId}/thumb_${docId}.jpg`
    fs.writeFileSync(absFromRel(relPath), jpeg)
    await prisma.document.updateMany({
      where: { id: docId, deletionStatus: "active" },
      data: { thumbnailUrl: storageUrl(relPath) },
    })
  } catch (err) {
    console.warn(`[archival] No thumbnail for ${path.basename(file)} of ${docId}:`, err)
  }
}

const LABELS: Record<keyof Metadata, string> = {
  title: "judul",
  documentNumber: "nomor",
  category: "kategori",
  classificationCode: "kode klasifikasi",
  year: "tahun",
  date: "tanggal",
  applicantName: "pemohon",
  applicantNik: "NIK",
  description: "deskripsi",
  storageLocation: "lokasi penyimpanan",
  tags: "tag",
}

const NOT_EMBEDDED = new Set(["classificationCode", "storageLocation"])

const nextVersion = (version: string) => `v${(parseInt(version.replace(/^v/i, ""), 10) || 1) + 1}.0`

/** Change a Document's metadata. Every real change raises its Version. */
export async function editDocument(user: CurrentUser, id: string, body: Record<string, unknown>, req?: Request) {
  const metadata = readMetadata(body)
  const existing = await prisma.document.findUnique({ where: { id } })
  if (!existing) throw new ApiError(404, "Dokumen tidak ditemukan.")
  if (existing.deletionStatus === "deleted") throw new ApiError(400, "Dokumen sudah dihapus permanen.")

  const changed = (Object.keys(metadata) as (keyof Metadata)[]).filter(
    (field) => String(metadata[field]) !== String(existing[field])
  )
  if (changed.length === 0) return existing

  const reembed = changed.some((field) => !NOT_EMBEDDED.has(field))
  const embedding = reembed ? await embedDocument({ ...existing, ...metadata }, existing.ocrFullText) : null

  const updated = await prisma.$transaction(async (tx) => {
    // The version guards against someone else saving, or the document being deleted, in the meantime.
    const { count } = await tx.document.updateMany({
      where: { id, version: existing.version, deletionStatus: existing.deletionStatus },
      data: { ...metadata, version: nextVersion(existing.version), updatedAt: new Date() },
    })
    if (count === 0) throw new ApiError(409, "Dokumen baru saja diubah oleh pengguna lain. Muat ulang lalu coba lagi.")
    if (reembed) await saveDocumentEmbedding(id, embedding, tx)
    return tx.document.findUniqueOrThrow({ where: { id } })
  })

  const details = changed.map((field) =>
    // The audit log is not the place for national id numbers.
    field === "applicantNik" ? LABELS[field] : `${LABELS[field]}: "${short(existing[field])}" → "${short(metadata[field])}"`
  )
  await audit(user, "edit", "Memperbarui Dokumen", updated.title, `Metadata diubah (${updated.version}): ${details.join(", ")}`, req)
  return updated
}

const short = (value: unknown) => {
  const text = String(value)
  return text.length > 50 ? `${text.slice(0, 50)}...` : text
}

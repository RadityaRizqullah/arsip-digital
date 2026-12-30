/**
 * POST /api/upload-jobs/[id]/confirm
 *
 * Called when the user explicitly confirms the document on the review form.
 * This is the ONLY place that:
 *   1. Moves the file from storage/temp/<jobId>/ → storage/documents/<docId>/
 *   2. Creates the Document record in the database
 *   3. Updates the job status to "completed" and links it to the new document
 *   4. Updates the job filePath to the permanent location
 *
 * If any step fails the filesystem change is rolled back (file moved back).
 */

import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { requireUser, audit } from "@/lib/auth"
import {
  absFromRel,
  relDocsPath,
  absDocsPath,
  extOf,
  moveFile,
  rmDir,
  ensureStorageDirs,
} from "@/lib/storage"
import { generateEmbeddingWithMeta, buildDocumentText, type EmbeddingResult } from "@/lib/embedding"
import path from "path"
import fs from "fs"

export const dynamic = "force-dynamic"

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: jobId } = await params

  try {
    const user = await requireUser()

    // ── 1. Fetch and validate the job ──────────────────────────────────────
    const job = await prisma.documentUploadJob.findUnique({ where: { id: jobId } })
    if (!job || job.userId !== user.id) {
      return NextResponse.json({ success: false, error: "Job not found" }, { status: 404 })
    }
    if (job.status === "completed") {
      // Already confirmed — return the linked document id if available
      const existing = job.finalMetadata as Record<string, unknown> | null
      return NextResponse.json({
        success: true,
        alreadyConfirmed: true,
        documentId: existing?.documentId ?? null,
      })
    }
    if (!["awaiting_review", "uploaded", "failed"].includes(job.status)) {
      return NextResponse.json({
        success: false,
        error: `Cannot confirm a job with status "${job.status}". Wait for processing to finish.`,
      }, { status: 409 })
    }

    // ── 2. Parse and validate submitted metadata ────────────────────────────
    const body = await req.json()
    const {
      title,
      documentNumber,
      category,
      classificationCode,
      year,
      date,
      applicantName,
      applicantNik,
      description,
      storageLocation,
      tags,
      ocrSnippet,
      ocrFullText,
      ocrConfidence,
    } = body as Record<string, string | number | undefined>

    if (!title || !category || !year) {
      return NextResponse.json({ success: false, error: "title, category, dan year wajib diisi." }, { status: 400 })
    }

    // ── 3. Generate a document UUID and resolve file paths ─────────────────
    const docId = crypto.randomUUID()

    ensureStorageDirs()

    // Resolve source (temp) file
    const srcAbsPath = job.filePath.includes("/") || job.filePath.includes("\\")
      ? absFromRel(job.filePath)        // new structure: storage/temp/<jobId>/original.pdf
      : path.join(process.cwd(), "uploads", job.filePath) // legacy flat structure

    if (!fs.existsSync(srcAbsPath)) {
      return NextResponse.json({ success: false, error: "Source file not found on disk. The upload may have expired." }, { status: 404 })
    }

    const ext = extOf(srcAbsPath)
    const dstAbsPath = absDocsPath(docId, ext)
    const dstRelPath = relDocsPath(docId, ext)

    // ── 4. Move the file (atomic-ish, with rollback) ──────────────────────
    let fileMoved = false
    try {
      moveFile(srcAbsPath, dstAbsPath)
      fileMoved = true
    } catch (moveErr) {
      console.error("[confirm] File move failed:", moveErr)
      return NextResponse.json({ success: false, error: "Gagal memindahkan file ke penyimpanan permanen." }, { status: 500 })
    }

    // ── 5. Create the Document and update the job atomically ──────────────
    const fileType = job.fileType ?? (
      ext === ".jpg" || ext === ".jpeg" ? "JPG" :
      ext === ".png" ? "PNG" :
      ext === ".pdf" ? "PDF" :
      ext === ".docx" ? "DOCX" :
      ext === ".doc" ? "DOC" :
      ext === ".xlsx" ? "XLSX" :
      ext === ".xls" ? "XLS" :
      ext === ".webp" ? "WEBP" :
      ext === ".tiff" || ext === ".tif" ? "TIFF" :
      ext === ".bmp" ? "BMP" :
      "PDF"
    )
    const fileSize = job.fileSize ?? "0 KB"
    const fileUrl = `/api/storage/${dstRelPath.split("/").map(encodeURIComponent).join("/")}`

    // ── 5.5. Generate thumbnail for images (non-office docs) ──────────────
    // For image files, use the file itself as thumbnail
    // For PDFs, generate thumbnail in background (handled below)
    // For office docs (DOCX, XLSX), no inline thumbnail
    const isImageType = [".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tiff", ".tif"].includes(ext)
    let initialThumbnailUrl: string | null = null
    if (isImageType) {
      initialThumbnailUrl = fileUrl
    }

    // Gate embedding: check semantic_search_enabled setting
    // ponytail: inline setting fetch; extract if more routes need setting evaluation
    const semanticSetting = await prisma.setting.findUnique({ where: { key: "semantic_search_enabled" } })
    const semanticSearchEnabled = semanticSetting?.value !== "false"

    let embeddingResult: EmbeddingResult | null = null
    if (semanticSearchEnabled) {
      const textToEmbed = buildDocumentText({
        title: String(title),
        documentNumber: String(documentNumber ?? ""),
        category: String(category),
        year: String(year),
        date: String(date ?? ""),
        applicantName: String(applicantName ?? ""),
        applicantNik: String(applicantNik ?? ""),
        rtRw: "",
        description: String(description ?? ""),
        tags: String(tags ?? ""),
        ocrText: String(ocrFullText ?? ""),
      })
      try { embeddingResult = await generateEmbeddingWithMeta(textToEmbed) } catch { embeddingResult = null }
    }

    const tagsArray = (String(tags ?? ""))
      .split(",").map((t) => t.trim()).filter(Boolean)

    let document: { id: string; createdAt: Date }
    try {
      const result = await prisma.$transaction(async (tx) => {
        const doc = await tx.document.create({
          data: {
            id: docId,
            title: String(title),
            documentNumber: String(documentNumber ?? ""),
            category: String(category),
            classificationCode: classificationCode ? String(classificationCode) : "",
            year: parseInt(String(year), 10),
            date: date ? String(date) : "",
            fileType,
            fileSize,
            fileUrl,
            storagePath: dstRelPath,
            uploadedBy: user.name,
            applicantName: applicantName ? String(applicantName) : "",
            applicantNik: applicantNik ? String(applicantNik) : "",
            rtRw: "",
            description: description ? String(description) : "",
            storageLocation: storageLocation ? String(storageLocation) : "",
            tags: tagsArray,
            ocrSnippet: ocrSnippet ? String(ocrSnippet) : null,
            ocrFullText: ocrFullText ? String(ocrFullText) : null,
            ocrConfidence: ocrConfidence ? Number(ocrConfidence) : 0,
            thumbnailUrl: initialThumbnailUrl,
            status: "active",
            embeddingSkipped: !semanticSearchEnabled || !embeddingResult,
            embeddingModel: embeddingResult?.model ?? null,
            embeddingDim: embeddingResult?.dimensions ?? null,
          },
          select: { id: true, createdAt: true },
        })

        // Mark the job as completed and record the permanent file path
        await tx.documentUploadJob.update({
          where: { id: jobId },
          data: {
            status: "completed",
            filePath: dstRelPath,
            finalMetadata: { ...body, documentId: docId },
          },
        })

        // Update embedding inside the transaction so document metadata and vector stay atomic
        if (embeddingResult) {
          const vectorStr = `[${embeddingResult.embedding.join(",")}]`
          await tx.$executeRaw`UPDATE documents SET embedding = ${vectorStr}::vector WHERE id = ${docId}`
        }

        return doc
      })
      document = result
    } catch (dbErr) {
      // DB failed — roll back the file move
      if (fileMoved) {
        try {
          moveFile(dstAbsPath, srcAbsPath)
        } catch (rollbackErr) {
          console.error("[confirm] Rollback move failed:", rollbackErr)
          // The file is now at dst but DB failed — log for manual recovery
        }
      }
      console.error("[confirm] DB transaction failed:", dbErr)
      return NextResponse.json({ success: false, error: "Gagal menyimpan dokumen ke database." }, { status: 500 })
    }

    // ── 6. Generate thumbnail for PDFs (non-critical, async) ──────────────
    // Fire-and-forget: update thumbnailUrl on the document after generation
    // Images already have thumbnail set above; office docs don't get thumbnails
    if (fileType.toUpperCase() === "PDF") {
      // Fire thumbnail generation in background — don't block the response
      const OCR_SERVICE_URL = process.env.OCR_SERVICE_URL ?? "http://127.0.0.1:8765"
      setImmediate(async () => {
        try {
          const fileBuffer = fs.readFileSync(dstAbsPath)
          const blob = new Blob([fileBuffer], { type: "application/pdf" })
          const thumbForm = new FormData()
          thumbForm.append("file", blob, path.basename(dstAbsPath))
          const thumbRes = await fetch(`${OCR_SERVICE_URL}/thumbnail`, {
            method: "POST",
            body: thumbForm,
            signal: AbortSignal.timeout(30_000),
          })
          if (thumbRes.ok) {
            const thumbData = await thumbRes.json() as Record<string, unknown>
            if (thumbData.thumbnail_b64) {
              // Save thumb next to the document
              const thumbFilename = `thumb_${docId}.jpg`
              const thumbPath = path.join(path.dirname(dstAbsPath), thumbFilename)
              const thumbBuffer = Buffer.from(String(thumbData.thumbnail_b64), "base64")
              fs.writeFileSync(thumbPath, thumbBuffer)
              const thumbUrl = `/api/storage/documents/${docId}/${thumbFilename}`
              await prisma.document.update({
                where: { id: docId },
                data: { thumbnailUrl: thumbUrl, thumbnailPath: thumbPath },
              }).catch(() => {})
            }
          }
        } catch {
          // Thumbnail generation is non-critical — ignore failures
        }
      })
    }

    // ── 7. Clean up the now-empty temp job directory ──────────────────────
    if (job.filePath.includes("/") || job.filePath.includes("\\")) {
      const tempJobDir = path.dirname(srcAbsPath)
      rmDir(tempJobDir)
    }

    // ── 7. Audit ──────────────────────────────────────────────────────────
    try {
      await audit(user, "upload", "Unggah Arsip Digital", String(title), "Dokumen berhasil dikonfirmasi dan diarsipkan", req)
    } catch {}

    return NextResponse.json({ success: true, id: document.id, createdAt: document.createdAt })
  } catch (err) {
    console.error("[upload-jobs/[id]/confirm]", err)
    return NextResponse.json({ success: false, error: "Terjadi kesalahan saat mengkonfirmasi dokumen." }, { status: 500 })
  }
}

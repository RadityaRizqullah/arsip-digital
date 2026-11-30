import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { currentUser } from "@/lib/auth"
import { suggestDocumentMetadata } from "@/lib/llm"
import fs from "fs"
import path from "path"
import { absFromRel } from "@/lib/storage"

export const dynamic = "force-dynamic"

const OCR_SERVICE_URL = process.env.OCR_SERVICE_URL ?? "http://127.0.0.1:8765"

/**
 * Run OCR + AI suggest for a job.
 * Called in a fire-and-forget manner — response is sent before this finishes.
 */
async function runProcessing(jobId: string): Promise<void> {
  // Prevent double-processing: atomically mark as processing_ocr only if still queued
  const updated = await prisma.documentUploadJob.updateMany({
    where: { id: jobId, status: { in: ["uploaded", "queued"] } },
    data: { status: "processing_ocr", progress: 10 },
  })

  if (updated.count === 0) {
    // Already being processed by another request — bail out
    return
  }

  let job = await prisma.documentUploadJob.findUnique({ where: { id: jobId } })
  if (!job) return

  // Gate OCR: read both feature settings
  const [semanticSetting, aiSetting] = await Promise.all([
    prisma.setting.findUnique({ where: { key: "semantic_search_enabled" } }),
    prisma.setting.findUnique({ where: { key: "ai_suggest_enabled" } }),
  ])
  const semanticEnabled = semanticSetting?.value !== "false"
  const aiEnabled = aiSetting?.value !== "false"

  // When both settings disabled: skip OCR entirely and advance directly to awaiting_review step 4
  // ponytail: inline setting check; extract helper if more pipeline stages get gated
  if (!semanticEnabled && !aiEnabled) {
    await prisma.documentUploadJob.update({
      where: { id: jobId },
      data: {
        status: "awaiting_review",
        progress: 100,
        currentStep: 4,
        extractedText: "",
      },
    })
    return
  }

  // ── OCR ──────────────────────────────────────────────────────────────────
  let extractedText = ""
  let ocrEngine: string | null = null

  try {
    // filePath is a relative path from storage root, e.g. "temp/<id>/original.pdf"
    // Support legacy flat-uploads paths (no slash = old format, stored directly in uploads/)
    const filePath = job.filePath.includes("/") || job.filePath.includes("\\")
      ? absFromRel(job.filePath)
      : path.join(process.cwd(), "uploads", job.filePath)
    if (!fs.existsSync(filePath)) {
      throw new Error("Uploaded file not found on disk.")
    }

    const fileBuffer = fs.readFileSync(filePath)
    const blob = new Blob([fileBuffer])
    const ocrForm = new FormData()
    ocrForm.append("file", blob, job.originalName || job.filePath)

    const ocrRes = await fetch(`${OCR_SERVICE_URL}/extract`, {
      method: "POST",
      body: ocrForm,
      signal: AbortSignal.timeout(120_000),
    })

    if (!ocrRes.ok) {
      const errBody = await ocrRes.text()
      throw new Error(`OCR service error ${ocrRes.status}: ${errBody}`)
    }

    const ocrData = await ocrRes.json()
    if (!ocrData.success) throw new Error(ocrData.error ?? "OCR failed")

    extractedText = (ocrData.text as string) ?? ""
    ocrEngine = (ocrData.ocrEngine as string) ?? null

    await prisma.documentUploadJob.update({
      where: { id: jobId },
      data: {
        status: "processing_ai",
        progress: 60,
        extractedText,
        ocrEngine,
      },
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error(`[job ${jobId}] OCR failed:`, msg)
    await prisma.documentUploadJob.update({
      where: { id: jobId },
      data: {
        status: "failed",
        progress: 100,
        errorMessage: `OCR Error: ${msg}`,
      },
    })
    return
  }

  // ── AI Suggest ───────────────────────────────────────────────────────────
  try {
    let suggestedMetadata = null
    if (aiEnabled && extractedText.trim().length >= 20) {
      suggestedMetadata = await suggestDocumentMetadata(extractedText.trim())
    }

    await prisma.documentUploadJob.update({
      where: { id: jobId },
      data: {
        status: "awaiting_review",
        progress: 100,
        currentStep: aiEnabled ? 3 : 4,
        suggestedMetadata: suggestedMetadata ?? undefined,
      },
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error(`[job ${jobId}] AI suggest failed:`, msg)
    // AI failure is non-fatal: place job at review step without suggestions
    await prisma.documentUploadJob.update({
      where: { id: jobId },
      data: {
        status: "awaiting_review",
        progress: 100,
        currentStep: 4,
        errorMessage: `AI Suggest Error: ${msg}`,
      },
    })
  }
}

// POST /api/upload-jobs/[id]/process — trigger background processing (owner only)
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await currentUser()
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const job = await prisma.documentUploadJob.findUnique({ where: { id } })
    if (!job || job.userId !== user.id) {
      return NextResponse.json({ success: false, error: "Job not found" }, { status: 404 })
    }

    // Idempotent: only trigger if not already running/done
    const alreadyRunning = ["processing_ocr", "processing_ai", "awaiting_review", "completed"].includes(job.status)
    if (alreadyRunning) {
      return NextResponse.json({ success: true, status: job.status, message: "Already processing or complete." })
    }

    // Queue the job
    await prisma.documentUploadJob.update({
      where: { id },
      data: { status: "queued", progress: 5 },
    })

    // Fire-and-forget: run processing independently of the HTTP response lifecycle
    // Using setImmediate ensures the response returns before processing begins
    setImmediate(() => {
      runProcessing(id).catch((err) => {
        console.error(`[job ${id}] Unhandled error in runProcessing:`, err)
        // Best-effort: mark as failed if something unexpected happens
        prisma.documentUploadJob.update({
          where: { id },
          data: { status: "failed", errorMessage: String(err) },
        }).catch(() => {})
      })
    })

    return NextResponse.json({ success: true, status: "queued" })
  } catch (err) {
    console.error("[upload-jobs/[id]/process POST]", err)
    return NextResponse.json({ success: false, error: "Failed to trigger processing." }, { status: 500 })
  }
}

// POST /api/upload-jobs/[id]/process?action=retry — retry after failure (owner only)
export async function PUT(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await currentUser()
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const job = await prisma.documentUploadJob.findUnique({ where: { id } })
    if (!job || job.userId !== user.id) return NextResponse.json({ success: false, error: "Job not found" }, { status: 404 })
    if (job.status !== "failed") {
      return NextResponse.json({ success: false, error: "Only failed jobs can be retried." }, { status: 400 })
    }

    await prisma.documentUploadJob.update({
      where: { id },
      data: { status: "queued", progress: 5, errorMessage: null },
    })

    setImmediate(() => {
      runProcessing(id).catch((err) => {
        console.error(`[job ${id}] Retry error:`, err)
        prisma.documentUploadJob.update({
          where: { id },
          data: { status: "failed", errorMessage: String(err) },
        }).catch(() => {})
      })
    })

    return NextResponse.json({ success: true, status: "queued" })
  } catch (err) {
    console.error("[upload-jobs/[id]/process PUT]", err)
    return NextResponse.json({ success: false, error: "Failed to retry job." }, { status: 500 })
  }
}

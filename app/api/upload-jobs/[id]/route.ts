import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { currentUser } from "@/lib/auth"
import { absFromRel, rmDir } from "@/lib/storage"
import path from "path"
import fs from "fs"

export const dynamic = "force-dynamic"

// GET /api/upload-jobs/[id] — fetch current job state (owner only)
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await currentUser()
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const job = await prisma.documentUploadJob.findUnique({
      where: { id },
    })

    if (!job) {
      return NextResponse.json({ success: false, error: "Job not found" }, { status: 404 })
    }

    // Ownership check — job must belong to the requesting user
    if (job.userId !== user.id) {
      return NextResponse.json({ success: false, error: "Job not found" }, { status: 404 })
    }

    return NextResponse.json({ success: true, job })
  } catch (err) {
    console.error("[upload-jobs/[id] GET]", err)
    return NextResponse.json({ success: false, error: "Failed to fetch job." }, { status: 500 })
  }
}

// PATCH /api/upload-jobs/[id] — update wizard step / final metadata from frontend (owner only)
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await currentUser()
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const existing = await prisma.documentUploadJob.findUnique({ where: { id } })
    if (!existing || existing.userId !== user.id) {
      return NextResponse.json({ success: false, error: "Job not found" }, { status: 404 })
    }

    const body = await req.json()

    const allowedFields: Record<string, boolean> = {
      currentStep: true,
      finalMetadata: true,
      status: true,
    }

    // Only pick allowed fields to prevent arbitrary overwrites
    const data: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(body)) {
      if (allowedFields[k]) data[k] = v
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ success: false, error: "No valid fields to update." }, { status: 400 })
    }

    const job = await prisma.documentUploadJob.update({
      where: { id },
      data,
    })

    return NextResponse.json({ success: true, job })
  } catch (err) {
    console.error("[upload-jobs/[id] PATCH]", err)
    return NextResponse.json({ success: false, error: "Failed to update job." }, { status: 500 })
  }
}

// DELETE /api/upload-jobs/[id] — cancel a job and clean up its temp file (owner only)
export async function DELETE(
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

    // Only cancel jobs that are not yet completed
    if (job.status === "completed") {
      return NextResponse.json({ success: false, error: "Cannot cancel a completed job." }, { status: 409 })
    }

    // Delete the temp file directory (storage/temp/<jobId>/)
    if (job.filePath) {
      try {
        if (job.filePath.includes("/") || job.filePath.includes("\\")) {
          // New structured path — delete the whole job subdirectory
          const absFile = absFromRel(job.filePath)
          const jobDir = path.dirname(absFile)
          rmDir(jobDir)
        } else {
          // Legacy flat path — just delete the file
          const legacyPath = path.join(process.cwd(), "uploads", job.filePath)
          if (fs.existsSync(legacyPath)) fs.unlinkSync(legacyPath)
        }
      } catch (e) {
        console.warn("[upload-jobs/[id] DELETE] Could not remove temp file:", e)
        // Non-fatal — proceed to delete the DB record
      }
    }

    await prisma.documentUploadJob.delete({ where: { id } })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("[upload-jobs/[id] DELETE]", err)
    return NextResponse.json({ success: false, error: "Failed to cancel job." }, { status: 500 })
  }
}

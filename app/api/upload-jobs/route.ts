import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { currentUser } from "@/lib/auth"
import path from "path"
import fs from "fs"

export const dynamic = "force-dynamic"

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_{2,}/g, "_")
}

// POST /api/upload-jobs — upload file and create a job record
export async function POST(req: NextRequest) {
  try {
    const user = await currentUser()

    const contentType = req.headers.get("content-type") ?? ""
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json({ success: false, error: "Expected multipart/form-data" }, { status: 400 })
    }

    const formData = await req.formData()
    const file = formData.get("file") as File | null
    if (!file) return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 })

    const allowedTypes = ["application/pdf", "image/jpeg", "image/png", "image/jpg"]
    const allowedExts = [".pdf", ".jpg", ".jpeg", ".png"]
    const ext = path.extname(file.name).toLowerCase()

    if (!allowedTypes.includes(file.type) && !allowedExts.includes(ext)) {
      return NextResponse.json({ success: false, error: "Tipe file tidak didukung. Gunakan PDF, JPG, atau PNG." }, { status: 400 })
    }

    const maxSize = 30 * 1024 * 1024
    if (file.size > maxSize) {
      return NextResponse.json({ success: false, error: "Ukuran file melebihi batas 30MB." }, { status: 400 })
    }

    // Save file to disk
    const uploadsDir = path.join(process.cwd(), "uploads")
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true })

    const timestamp = Date.now()
    const safeName = sanitizeFilename(file.name)
    const filename = `job_${timestamp}_${safeName}`
    const filePath = path.join(uploadsDir, filename)

    const arrayBuffer = await file.arrayBuffer()
    fs.writeFileSync(filePath, Buffer.from(arrayBuffer))

    const fileType = ext === ".jpg" || ext === ".jpeg" ? "JPG" : ext === ".png" ? "PNG" : "PDF"
    const fileSizeKb = Math.round(file.size / 1024)
    const fileSize = fileSizeKb >= 1024 ? `${(fileSizeKb / 1024).toFixed(1)} MB` : `${fileSizeKb} KB`

    // Create job record in DB
    const job = await prisma.documentUploadJob.create({
      data: {
        userId: user?.id ?? null,
        status: "uploaded",
        currentStep: 1,
        progress: 0,
        filePath: filename,
        originalName: file.name,
        fileType,
        fileSize,
      },
    })

    return NextResponse.json({
      success: true,
      jobId: job.id,
      filename,
      fileType,
      fileSize,
      originalName: file.name,
    })
  } catch (err) {
    console.error("[upload-jobs POST]", err)
    return NextResponse.json({ success: false, error: "Gagal membuat upload job." }, { status: 500 })
  }
}

// GET /api/upload-jobs?userId=... — list active jobs for current user
export async function GET(req: NextRequest) {
  try {
    const user = await currentUser()
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(req.url)
    const limit = Math.min(parseInt(searchParams.get("limit") ?? "10"), 50)

    const jobs = await prisma.documentUploadJob.findMany({
      where: {
        userId: user.id,
        status: { notIn: ["completed", "failed"] },
      },
      orderBy: { updatedAt: "desc" },
      take: limit,
      select: {
        id: true,
        status: true,
        currentStep: true,
        progress: true,
        originalName: true,
        fileType: true,
        fileSize: true,
        errorMessage: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    return NextResponse.json({ success: true, jobs })
  } catch (err) {
    console.error("[upload-jobs GET]", err)
    return NextResponse.json({ success: false, error: "Failed to retrieve jobs." }, { status: 500 })
  }
}

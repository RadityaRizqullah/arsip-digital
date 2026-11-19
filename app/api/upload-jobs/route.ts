import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { currentUser } from "@/lib/auth"
import path from "path"
import fs from "fs"
import {
  ensureStorageDirs,
  absTempPath,
  relTempPath,
  extOf,
} from "@/lib/storage"

export const dynamic = "force-dynamic"

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_{2,}/g, "_")
}

// POST /api/upload-jobs — upload file and create a job record
export async function POST(req: NextRequest) {
  try {
    const user = await currentUser()
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const contentType = req.headers.get("content-type") ?? ""
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json({ success: false, error: "Expected multipart/form-data" }, { status: 400 })
    }

    const formData = await req.formData()
    const file = formData.get("file") as File | null
    if (!file) return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 })

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/jpg",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
      "image/webp",
      "image/tiff",
      "image/bmp",
    ]
    const allowedExts = [".pdf", ".jpg", ".jpeg", ".png", ".docx", ".doc", ".xlsx", ".xls", ".webp", ".tiff", ".tif", ".bmp"]
    const ext = extOf(file.name)

    if (!allowedTypes.includes(file.type) && !allowedExts.includes(ext)) {
      return NextResponse.json({ success: false, error: "Tipe file tidak didukung. Gunakan PDF, DOCX, XLSX, JPG, PNG, atau format gambar lainnya." }, { status: 400 })
    }

    const maxSize = 30 * 1024 * 1024
    if (file.size > maxSize) {
      return NextResponse.json({ success: false, error: "Ukuran file melebihi batas 30MB." }, { status: 400 })
    }

    // Generate a job ID first so we can create the subdirectory
    const jobId = crypto.randomUUID()

    ensureStorageDirs()

    // Save file to storage/temp/<jobId>/original.<ext>
    const absPath = absTempPath(jobId, ext)
    fs.mkdirSync(path.dirname(absPath), { recursive: true })

    const arrayBuffer = await file.arrayBuffer()
    fs.writeFileSync(absPath, Buffer.from(arrayBuffer))

    const fileType = 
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
    const fileSizeKb = Math.round(file.size / 1024)
    const fileSize = fileSizeKb >= 1024 ? `${(fileSizeKb / 1024).toFixed(1)} MB` : `${fileSizeKb} KB`

    // Relative path stored in DB  e.g. "temp/<jobId>/original.pdf"
    const relPath = relTempPath(jobId, ext)

    // Create job record in DB with the pre-generated ID
    const job = await prisma.documentUploadJob.create({
      data: {
        id: jobId,
        userId: user.id,
        status: "uploaded",
        currentStep: 1,
        progress: 0,
        filePath: relPath,
        originalName: file.name,
        fileType,
        fileSize,
      },
    })

    return NextResponse.json({
      success: true,
      jobId: job.id,
      filePath: relPath,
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
    })

    return NextResponse.json({ success: true, jobs })
  } catch (err) {
    console.error("[upload-jobs GET]", err)
    return NextResponse.json({ success: false, error: "Gagal mengambil daftar job." }, { status: 500 })
  }
}

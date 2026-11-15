import { NextRequest, NextResponse } from "next/server"
import path from "path"
import fs from "fs"

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_{2,}/g, "_")
}

// GET - Serve temp file
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const tempPath = searchParams.get("path")
    if (!tempPath) return NextResponse.json({ success: false, error: "path required" }, { status: 400 })

    const tempFilePath = path.join(process.cwd(), "uploads", tempPath)
    if (!fs.existsSync(tempFilePath)) {
      return NextResponse.json({ success: false, error: "Temporary file not found" }, { status: 404 })
    }

    const fileBuffer = fs.readFileSync(tempFilePath)
    const ext = path.extname(tempFilePath).toLowerCase()
    
    let contentType = "application/octet-stream"
    if (ext === ".pdf") contentType = "application/pdf"
    else if (ext === ".jpg" || ext === ".jpeg") contentType = "image/jpeg"
    else if (ext === ".png") contentType = "image/png"

    return new NextResponse(fileBuffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${path.basename(tempFilePath)}"`,
      },
    })
  } catch (err) {
    console.error("[upload/temp GET] error:", err)
    return NextResponse.json({ success: false, error: "Gagal membaca file sementara." }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    const file = formData.get("file") as File | null
    if (!file) return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 })

    const allowedTypes = ["application/pdf", "image/jpeg", "image/png", "image/jpg"]
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ success: false, error: "Tipe file tidak didukung. Gunakan PDF, JPG, atau PNG." }, { status: 400 })
    }

    const maxSize = 20 * 1024 * 1024
    if (file.size > maxSize) return NextResponse.json({ success: false, error: "Ukuran file melebihi batas 20MB." }, { status: 400 })

    const tempDir = path.join(process.cwd(), "uploads", "temp")
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true })

    const timestamp = Date.now()
    const safeName = sanitizeFilename(file.name)
    const filename = `${timestamp}_${safeName}`
    const tempPath = path.join(tempDir, filename)

    const arrayBuffer = await file.arrayBuffer()
    fs.writeFileSync(tempPath, Buffer.from(arrayBuffer))

    const ext = path.extname(file.name).toLowerCase()
    const fileType = ext === ".jpg" || ext === ".jpeg" ? "JPG" : ext === ".png" ? "PNG" : "PDF"
    const fileSizeKb = Math.round(file.size / 1024)
    const fileSize = fileSizeKb >= 1024 ? `${(fileSizeKb / 1024).toFixed(1)} MB` : `${fileSizeKb} KB`

    return NextResponse.json({
      success: true,
      tempPath: `temp/${filename}`,
      fileType,
      fileSize,
      originalName: file.name,
    })
  } catch (err) {
    console.error("[upload/temp] error:", err)
    return NextResponse.json({ success: false, error: "Gagal mengunggah file sementara." }, { status: 500 })
  }
}

// Move temp file to permanent storage
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json()
    const { tempPath } = body
    if (!tempPath) return NextResponse.json({ success: false, error: "tempPath required" }, { status: 400 })

    const tempFilePath = path.join(process.cwd(), "uploads", tempPath)
    if (!fs.existsSync(tempFilePath)) {
      return NextResponse.json({ success: false, error: "Temporary file not found" }, { status: 404 })
    }

    const uploadsDir = path.join(process.cwd(), "uploads")
    const filename = path.basename(tempPath)
    const permanentPath = path.join(uploadsDir, filename)

    fs.renameSync(tempFilePath, permanentPath)

    return NextResponse.json({
      success: true,
      filename,
    })
  } catch (err) {
    console.error("[upload/temp PATCH] error:", err)
    return NextResponse.json({ success: false, error: "Gagal memindahkan file." }, { status: 500 })
  }
}

// Delete temp file
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const tempPath = searchParams.get("path")
    if (!tempPath) return NextResponse.json({ success: false, error: "path required" }, { status: 400 })

    const tempFilePath = path.join(process.cwd(), "uploads", tempPath)
    if (fs.existsSync(tempFilePath)) {
      fs.unlinkSync(tempFilePath)
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("[upload/temp DELETE] error:", err)
    return NextResponse.json({ success: false, error: "Gagal menghapus file sementara." }, { status: 500 })
  }
}

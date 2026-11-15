import { NextRequest, NextResponse } from "next/server"
import path from "path"
import fs from "fs"

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_{2,}/g, "_")
}

export async function POST(req: NextRequest) {
  try {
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
    const ext = path.extname(file.name).toLowerCase()
    const allowedExts = [".pdf", ".jpg", ".jpeg", ".png", ".docx", ".doc", ".xlsx", ".xls", ".webp", ".tiff", ".tif", ".bmp"]
    if (!allowedTypes.includes(file.type) && !allowedExts.includes(ext)) {
      return NextResponse.json({ success: false, error: "Tipe file tidak didukung. Gunakan PDF, DOCX, XLSX, JPG, PNG, atau format lainnya." }, { status: 400 })
    }

    const maxSize = 20 * 1024 * 1024
    if (file.size > maxSize) return NextResponse.json({ success: false, error: "Ukuran file melebihi batas 20MB." }, { status: 400 })

    const uploadsDir = path.join(process.cwd(), "uploads")
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true })

    const timestamp = Date.now()
    const safeName = sanitizeFilename(file.name)
    const filename = `${timestamp}_${safeName}`
    const filePath = path.join(uploadsDir, filename)

    const arrayBuffer = await file.arrayBuffer()
    fs.writeFileSync(filePath, Buffer.from(arrayBuffer))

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

    return NextResponse.json({ success: true, filename, fileType, fileSize, originalName: file.name })
  } catch (err) {
    console.error("[upload] error:", err)
    return NextResponse.json({ success: false, error: "Gagal mengunggah file." }, { status: 500 })
  }
}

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

    if (!file) {
      return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 })
    }

    const allowedTypes = ["application/pdf", "image/jpeg", "image/png", "image/jpg"]
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { success: false, error: "Tipe file tidak didukung. Gunakan PDF, JPG, atau PNG." },
        { status: 400 }
      )
    }

    const maxSize = 20 * 1024 * 1024
    if (file.size > maxSize) {
      return NextResponse.json(
        { success: false, error: "Ukuran file melebihi batas 20MB." },
        { status: 400 }
      )
    }

    const uploadsDir = path.join(process.cwd(), "uploads")
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true })
    }

    const timestamp = Date.now()
    const safeName = sanitizeFilename(file.name)
    const filename = `${timestamp}_${safeName}`
    const filePath = path.join(uploadsDir, filename)

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    fs.writeFileSync(filePath, buffer)

    const ext = path.extname(file.name).toLowerCase()
    let fileType = "PDF"
    if (ext === ".jpg" || ext === ".jpeg") fileType = "JPG"
    else if (ext === ".png") fileType = "PNG"

    const fileSizeKb = Math.round(file.size / 1024)
    const fileSize = fileSizeKb >= 1024
      ? `${(fileSizeKb / 1024).toFixed(1)} MB`
      : `${fileSizeKb} KB`

    return NextResponse.json({
      success: true,
      filename,
      fileType,
      fileSize,
      originalName: file.name,
    })
  } catch (err) {
    console.error("[upload] error:", err)
    return NextResponse.json({ success: false, error: "Gagal mengunggah file." }, { status: 500 })
  }
}

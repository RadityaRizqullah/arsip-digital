import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { requireUser, audit, apiError } from "@/lib/auth"
import { absFromRel } from "@/lib/storage"
import { generateEmbedding, buildDocumentText } from "@/lib/embedding"
import fs from "fs"
import path from "path"

export const dynamic = "force-dynamic"

const OCR_SERVICE_URL = process.env.OCR_SERVICE_URL ?? "http://127.0.0.1:8765"

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["admin"])
    const { id } = await params

    const doc = await prisma.document.findUnique({ where: { id } })
    if (!doc) {
      return NextResponse.json({ success: false, error: "Dokumen tidak ditemukan." }, { status: 404 })
    }

    if (!doc.embeddingSkipped) {
      return NextResponse.json({ success: false, error: "Dokumen sudah diindeks." }, { status: 409 })
    }

    if (!doc.storagePath) {
      return NextResponse.json({ success: false, error: "Lokasi file dokumen tidak ditemukan." }, { status: 404 })
    }

    const filePath = doc.storagePath.includes("/") || doc.storagePath.includes("\\")
      ? absFromRel(doc.storagePath)
      : path.join(process.cwd(), "uploads", doc.storagePath)

    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ success: false, error: "File dokumen tidak ditemukan pada penyimpanan." }, { status: 404 })
    }

    // Read file and POST to OCR service
    let extractedText = ""
    try {
      const fileBuffer = fs.readFileSync(filePath)
      const blob = new Blob([fileBuffer])
      const ocrForm = new FormData()
      ocrForm.append("file", blob, path.basename(filePath))

      const ocrRes = await fetch(`${OCR_SERVICE_URL}/extract`, {
        method: "POST",
        body: ocrForm,
        signal: AbortSignal.timeout(120_000),
      })

      if (!ocrRes.ok) {
        return NextResponse.json({ success: false, error: "Layanan OCR tidak dapat dihubungi." }, { status: 503 })
      }

      const ocrData = await ocrRes.json()
      if (!ocrData.success) {
        return NextResponse.json({ success: false, error: ocrData.error ?? "Layanan OCR gagal mengekstrak file." }, { status: 503 })
      }

      extractedText = (ocrData.text as string) ?? ""
    } catch {
      return NextResponse.json({ success: false, error: "Layanan OCR tidak dapat dihubungi." }, { status: 503 })
    }

    // Generate embedding
    // ponytail: inline single-doc embedding generation; add bulk job queue if large batch runs needed
    let embedding: number[] | null = null
    try {
      const textToEmbed = buildDocumentText({
        title: doc.title,
        documentNumber: doc.documentNumber ?? "",
        category: doc.category,
        year: String(doc.year),
        date: doc.date ?? "",
        applicantName: doc.applicantName ?? "",
        applicantNik: doc.applicantNik ?? "",
        rtRw: doc.rtRw ?? "",
        description: doc.description ?? "",
        tags: Array.isArray(doc.tags) ? doc.tags.join(", ") : String(doc.tags ?? ""),
        ocrText: extractedText,
      })
      embedding = await generateEmbedding(textToEmbed)
      if (!embedding) {
        return NextResponse.json({ success: false, error: "Gagal menghasilkan embedding." }, { status: 500 })
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return NextResponse.json({ success: false, error: `Embedding gagal: ${msg}` }, { status: 500 })
    }

    const ocrSnippet = extractedText.slice(0, 500).trim() || null
    const ocrFullText = extractedText || null

    await prisma.$transaction(async (tx) => {
      await tx.document.update({
        where: { id },
        data: {
          ocrFullText,
          ocrSnippet,
          embeddingSkipped: false,
        },
      })

      const vectorStr = `[${embedding.join(",")}]`
      await tx.$executeRaw`UPDATE documents SET embedding = ${vectorStr}::vector WHERE id = ${id}`
    })

    await audit(user, "update", "Embed Now", doc.title, `Dokumen ${doc.id} berhasil diindeks`, req)

    return NextResponse.json({ success: true, id })
  } catch (error) {
    return apiError(error)
  }
}

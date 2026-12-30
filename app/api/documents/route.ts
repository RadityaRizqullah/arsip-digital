import { NextRequest, NextResponse } from "next/server"
import prisma, { Prisma } from "@/lib/db"
import { generateEmbeddingWithMeta, buildDocumentText, type EmbeddingResult } from "@/lib/embedding"
import { apiError, audit, requireUser, currentUser } from "@/lib/auth"

export interface SaveDocumentBody {
  title: string
  documentNumber: string
  category: string
  classificationCode?: string
  year: string
  date: string
  fileType?: string
  fileSize?: string
  fileUrl?: string
  storagePath?: string
  uploadedBy?: string
  applicantName?: string
  applicantNik?: string
  description: string
  tags: string
  ocrSnippet?: string
  ocrFullText?: string
  storageLocation: string
  ocrConfidence?: number
  thumbnailUrl?: string | null
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser()
    const body: SaveDocumentBody = await req.json()
    body.uploadedBy = user.name

    const requiredFields = ["title", "category", "year"] as const
    for (const field of requiredFields) {
      if (!body[field]?.trim()) return NextResponse.json({ success: false, error: `Field '${field}' is required` }, { status: 400 })
    }

    const semanticSetting = await prisma.setting.findUnique({ where: { key: "semantic_search_enabled" } })
    const semanticSearchEnabled = semanticSetting?.value !== "false"

    const textToEmbed = buildDocumentText({
      title: body.title, documentNumber: body.documentNumber ?? "", category: body.category, year: body.year, date: body.date ?? "",
      applicantName: body.applicantName ?? "", applicantNik: body.applicantNik ?? "", rtRw: "",
      description: body.description ?? "", tags: body.tags ?? "", ocrText: body.ocrFullText,
    })

    let embeddingResult: EmbeddingResult | null = null
    if (semanticSearchEnabled) {
      try { embeddingResult = await generateEmbeddingWithMeta(textToEmbed) } catch { embeddingResult = null }
    }

    const tagsArray = (body.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean)

    const document = await prisma.$transaction(async (tx) => {
      const created = await tx.document.create({
        data: {
          title: body.title, documentNumber: body.documentNumber ?? "", category: body.category, classificationCode: body.classificationCode ?? "", year: parseInt(body.year, 10) || 0, date: body.date ?? "",
          fileType: body.fileType ?? "PDF", fileSize: body.fileSize ?? "", fileUrl: body.fileUrl ?? null, storagePath: body.storagePath ?? null, uploadedBy: body.uploadedBy ?? "system", status: "archived",
          applicantName: body.applicantName ?? "", applicantNik: body.applicantNik ?? "", rtRw: "", description: body.description ?? "",
          tags: tagsArray, ocrSnippet: body.ocrSnippet ?? null, ocrFullText: body.ocrFullText ?? null,
          storageLocation: body.storageLocation ?? "", ocrConfidence: body.ocrConfidence ?? 0, thumbnailUrl: body.thumbnailUrl ?? null,
          embeddingSkipped: !semanticSearchEnabled || !embeddingResult,
          embeddingModel: embeddingResult?.model ?? null,
          embeddingDim: embeddingResult?.dimensions ?? null,
        },
        select: { id: true, createdAt: true },
      })

      if (embeddingResult) {
        const vectorStr = `[${embeddingResult.embedding.join(",")}]`
        await tx.$executeRaw`UPDATE documents SET embedding = ${vectorStr}::vector WHERE id = ${created.id}`
      }

      return created
    })

    await audit(user, "upload", "Unggah Arsip Digital", body.title, "Dokumen dan metadata berhasil diarsipkan", req)
    return NextResponse.json({ success: true, id: document.id, createdAt: document.createdAt })
  } catch (error) {
    return apiError(error)
  }
}

export async function GET(req: NextRequest) {
  try {
    await requireUser()
    const { searchParams } = new URL(req.url)
    const category = searchParams.get("category")
    const year = searchParams.get("year")
    const status = searchParams.get("status")
    const search = searchParams.get("search")
    const uploadedBy = searchParams.get("uploadedBy")
    const mine = searchParams.get("mine")
    const limit = Math.min(parseInt(searchParams.get("limit") ?? "50", 10), 200)
    const offset = parseInt(searchParams.get("offset") ?? "0", 10)

    const where: Prisma.DocumentWhereInput = { deletedAt: null, deletionStatus: "active" }

    if (category) where.category = { contains: category, mode: "insensitive" }
    if (year) where.year = parseInt(year, 10)
    if (status) where.status = status
    if (mine === "1") {
      const user = await currentUser()
      if (user) where.uploadedBy = user.name
    } else if (uploadedBy) {
      where.uploadedBy = uploadedBy
    }
    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { documentNumber: { contains: search, mode: "insensitive" } },
        { applicantName: { contains: search, mode: "insensitive" } },
        { applicantNik: { contains: search, mode: "insensitive" } },
      ]
    }

    const [documents, total] = await prisma.$transaction([
      prisma.document.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
        select: { id: true, title: true, documentNumber: true, category: true, classificationCode: true, year: true, date: true, fileType: true, fileSize: true, fileUrl: true, storagePath: true, uploadedBy: true, status: true, deletionStatus: true, applicantName: true, applicantNik: true, rtRw: true, verifiedBy: true, version: true, description: true, tags: true, ocrSnippet: true, storageLocation: true, ocrConfidence: true, thumbnailUrl: true, createdAt: true, updatedAt: true, embeddingSkipped: true, embeddingModel: true, embeddingDim: true },
      }),
      prisma.document.count({ where }),
    ])

    return NextResponse.json({ success: true, documents, total })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

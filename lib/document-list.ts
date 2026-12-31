import prisma, { Prisma } from "@/lib/db"
import type { CurrentUser } from "@/lib/auth"
import { ACTIVE_DOCUMENT } from "@/lib/document-access"
import type { SortKey } from "@/lib/document-types"

const NEWEST: Prisma.DocumentOrderByWithRelationInput = { createdAt: "desc" }

const ORDER: Record<SortKey, Prisma.DocumentOrderByWithRelationInput> = {
  date_desc: NEWEST,
  date_asc: { createdAt: "asc" },
  title_asc: { title: "asc" },
  title_desc: { title: "desc" },
  category_asc: { category: "asc" },
  code_asc: { classificationCode: "asc" },
  year_desc: { year: "desc" },
  year_asc: { year: "asc" },
}

function intParam(params: URLSearchParams, name: string, fallback: number, min: number, max: number) {
  const value = parseInt(params.get(name) ?? "", 10)
  return Number.isNaN(value) ? fallback : Math.min(Math.max(value, min), max)
}

/** One page of the Archive. Filtering and sorting cover every active document, not just the page. */
export async function listDocuments(user: CurrentUser, params: URLSearchParams) {
  const scope: Prisma.DocumentWhereInput = { ...ACTIVE_DOCUMENT }
  if (params.get("mine") === "1") scope.uploadedById = user.id
  else if (params.get("uploadedBy")) scope.uploadedBy = params.get("uploadedBy")!

  const where: Prisma.DocumentWhereInput = { ...scope }
  const category = params.get("category")
  const classificationCode = params.get("classificationCode")
  const status = params.get("status")
  const search = params.get("search")
  if (category) where.category = { contains: category, mode: "insensitive" }
  if (classificationCode) where.classificationCode = classificationCode
  if (status) where.status = status
  if (params.get("year")) where.year = intParam(params, "year", 0, 0, 9999)
  if (search) {
    where.OR = (["title", "documentNumber", "applicantName", "applicantNik"] as const).map((field) => ({
      [field]: { contains: search, mode: "insensitive" },
    }))
  }

  const [documents, total, years] = await prisma.$transaction([
    prisma.document.findMany({
      where,
      // Ties need a fixed order, or a document can repeat or go missing between pages.
      orderBy: [ORDER[params.get("sort") as SortKey] ?? NEWEST, NEWEST, { id: "asc" }],
      skip: intParam(params, "offset", 0, 0, Number.MAX_SAFE_INTEGER),
      take: intParam(params, "limit", 50, 1, 200),
      select: { id: true, title: true, documentNumber: true, category: true, classificationCode: true, year: true, date: true, fileType: true, fileSize: true, fileUrl: true, storagePath: true, uploadedBy: true, status: true, deletionStatus: true, applicantName: true, applicantNik: true, rtRw: true, verifiedBy: true, version: true, description: true, tags: true, ocrSnippet: true, storageLocation: true, ocrConfidence: true, thumbnailUrl: true, createdAt: true, updatedAt: true, embeddingSkipped: true, embeddingModel: true, embeddingDim: true },
    }),
    prisma.document.count({ where }),
    prisma.document.findMany({ where: scope, distinct: ["year"], select: { year: true }, orderBy: { year: "desc" } }),
  ])

  return { documents, total, years: years.map((row) => row.year) }
}

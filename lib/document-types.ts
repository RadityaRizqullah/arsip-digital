export interface ArchiveDocument {
  id: string
  title: string
  documentNumber: string
  category: string
  classificationCode?: string
  year: number
  date: string
  fileType: string
  fileSize: string
  fileUrl?: string | null
  storagePath?: string | null
  thumbnailUrl?: string | null
  uploadedBy: string
  status: "archived" | "processing" | "needs_review"
  deletionStatus?: "active" | "pending_deletion" | "deleted"
  applicantName?: string
  applicantNik?: string
  rtRw: string
  verifiedBy?: string | null
  version?: string
  description: string
  ocrConfidence: number
  tags: string[]
  embeddingSkipped?: boolean
  embeddingModel?: string | null
  embeddingDim?: number | null
  ocrSnippet?: string | null
  ocrFullText?: string | null
  storageLocation: string
  createdAt: string
  updatedAt?: string
}

export type SortKey =
  | "date_desc" | "date_asc"
  | "title_asc" | "title_desc"
  | "category_asc"
  | "code_asc"
  | "year_desc" | "year_asc"

export const ARCHIVE_CATEGORIES = [
  { id: "kematian", name: "Surat Ket. Kematian", code: "SKM" },
  { id: "pindah", name: "Surat Ket. Pindah", code: "SKP" },
]

/** Letters state dates in words ("12 Januari 2024"); show those as typed. */
export function formatDate(date?: string | null): string {
  if (!date) return "-"
  const parsed = /^\d{4}-\d{2}-\d{2}/.test(date) ? new Date(date) : null
  if (!parsed || isNaN(parsed.getTime())) return date
  return parsed.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })
}

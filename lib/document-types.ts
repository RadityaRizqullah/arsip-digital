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

export const ARCHIVE_CATEGORIES = [
  { id: "kematian", name: "Surat Ket. Kematian", code: "SKM" },
  { id: "pindah", name: "Surat Ket. Pindah", code: "SKP" },
]

export interface ArchiveDocument {
  id: string
  title: string
  documentNumber: string
  category: string
  year: number
  date: string
  fileType: string
  fileSize: string
  fileUrl?: string | null
  storagePath?: string | null
  uploadedBy: string
  status: "archived" | "processing" | "needs_review"
  applicantName: string
  applicantNik: string
  rtRw: string
  verifiedBy?: string | null
  version?: string
  description: string
  ocrConfidence: number
  tags: string[]
  ocrSnippet?: string | null
  ocrFullText?: string | null
  storageLocation: string
  createdAt: string
  updatedAt?: string
}

export const ARCHIVE_CATEGORIES = [
  { id: "domisili", name: "Surat Ket. Domisili", code: "SKD" },
  { id: "usaha", name: "Surat Ket. Usaha (SKU)", code: "SKU" },
  { id: "kelahiran", name: "Surat Ket. Kelahiran", code: "SKL" },
  { id: "kematian", name: "Surat Ket. Kematian", code: "SKM" },
  { id: "pindah", name: "Surat Ket. Pindah", code: "SKP" },
]

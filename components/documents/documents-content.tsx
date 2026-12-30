"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { ArchiveDocument, ARCHIVE_CATEGORIES } from "@/lib/document-types"
import { needsDocumentReembed } from "@/lib/embedding-config"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { DeleteDocumentDialog } from "@/components/documents/delete-document-dialog"
import {
  Search, Eye, Download, FileText, Calendar, User, CheckCircle2, Clock,
  RotateCcw, LayoutGrid, List, Info, Hash, Folder, ArrowUpDown,
  FileImage, FileSpreadsheet, File,
  ChevronUp, ChevronDown, Loader2, Trash2, Share2, Sparkles,
} from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import Link from "next/link"

// ─── Sort ────────────────────────────────────────────────────────────────────

export type SortKey =
  | "date_desc" | "date_asc"
  | "title_asc" | "title_desc"
  | "category_asc"
  | "code_asc"
  | "year_desc" | "year_asc"

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "date_desc", label: "Terbaru" },
  { value: "date_asc", label: "Terlama" },
  { value: "year_desc", label: "Tahun Terbaru" },
  { value: "year_asc", label: "Tahun Terlama" },
  { value: "category_asc", label: "Kategori A–Z" },
  { value: "code_asc", label: "Kode Klasifikasi" },
  { value: "title_asc", label: "Judul A–Z" },
  { value: "title_desc", label: "Judul Z–A" },
]

export function sortDocuments(docs: ArchiveDocument[], key: SortKey): ArchiveDocument[] {
  return [...docs].sort((a, b) => {
    switch (key) {
      // "Terbaru" / "Terlama" → sort by database creation date (createdAt)
      case "date_desc": return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      case "date_asc": return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      case "title_asc": return a.title.localeCompare(b.title, "id")
      case "title_desc": return b.title.localeCompare(a.title, "id")
      case "category_asc": return (a.category ?? "").localeCompare(b.category ?? "", "id")
      case "code_asc": return (a.classificationCode ?? "").localeCompare(b.classificationCode ?? "", "id")
      // "Tahun Terbaru" / "Tahun Terlama" → sort by the document's year field (integer)
      case "year_desc": return (b.year ?? 0) - (a.year ?? 0)
      case "year_asc": return (a.year ?? 0) - (b.year ?? 0)
      default: return 0
    }
  })
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export const statusLabel: Record<string, string> = {
  archived: "Terarsip",
  processing: "Diproses",
  needs_review: "Perlu Review",
}

export const statusVariant: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  archived: "default",
  processing: "secondary",
  needs_review: "destructive",
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const statusIcon: Record<string, any> = {
  archived: CheckCircle2,
  processing: Clock,
  needs_review: RotateCcw,
}

interface Category { id: string; name: string; code: string; classificationCodes?: { id: string; code: string }[] }

export function fileTypeIcon(ft: string) {
  const t = (ft ?? "").toLowerCase()
  if (["jpg", "jpeg", "png", "gif", "webp", "svg"].includes(t)) return FileImage
  if (["xls", "xlsx", "csv"].includes(t)) return FileSpreadsheet
  if (t === "pdf") return FileText
  return File
}

export function fileTypeColor(ft: string) {
  const t = (ft ?? "").toLowerCase()
  if (["jpg", "jpeg", "png", "gif", "webp"].includes(t)) return "text-green-500"
  if (["xls", "xlsx", "csv"].includes(t)) return "text-emerald-500"
  if (t === "pdf") return "text-red-500"
  return "text-muted-foreground"
}

export function fileTypeBg(ft: string) {
  const t = (ft ?? "").toLowerCase()
  if (["jpg", "jpeg", "png", "gif", "webp"].includes(t)) return "bg-green-500/10"
  if (["xls", "xlsx", "csv"].includes(t)) return "bg-emerald-500/10"
  if (t === "pdf") return "bg-red-500/10"
  return "bg-muted"
}

export function formatDate(d: string) {
  if (!d) return "-"
  return new Date(d).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })
}

export function fileUrl(doc: ArchiveDocument) {
  return doc.fileUrl || (doc.storagePath ? `/api/files/${encodeURIComponent(doc.storagePath)}` : null)
}

// ─── Column Sort Icon ─────────────────────────────────────────────────────────

/** Renders the appropriate sort arrow for a table column header. */
export function ColSortIcon({ current, a, b }: { current: SortKey; a: SortKey; b?: SortKey }) {
  if (current === a) return <ChevronDown className="inline w-3 h-3 ml-1 align-middle" />
  if (b && current === b) return <ChevronUp className="inline w-3 h-3 ml-1 align-middle" />
  return <ArrowUpDown className="inline w-3 h-3 ml-1 align-middle opacity-30" />
}

// ─── Document Detail Modal ───────────────────────────────────────────────────

export function DocumentDetailModal({
  doc,
  open,
  onClose,
  isAdmin = false,
}: {
  doc: ArchiveDocument | null
  open: boolean
  onClose: () => void
  isAdmin?: boolean
}) {
  if (!doc) return null
  const url = fileUrl(doc)
  const StatusIcon = statusIcon[doc.status] ?? FileText

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-start gap-3 pr-6">
            <span className={`p-2 rounded-lg shrink-0 ${fileTypeBg(doc.fileType)}`}>
              {(() => { const Icon = fileTypeIcon(doc.fileType); return <Icon className={`w-5 h-5 ${fileTypeColor(doc.fileType)}`} /> })()}
            </span>
            <span className="line-clamp-2 text-left">{doc.title}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-1">
          <div className="flex flex-wrap gap-2">
            <Badge variant={statusVariant[doc.status] ?? "outline"} className="gap-1">
              <StatusIcon className="w-3 h-3" />
              {statusLabel[doc.status] ?? doc.status}
            </Badge>
            <Badge variant="outline" className="gap-1">
              <Folder className="w-3 h-3" />
              {doc.category || "-"}
            </Badge>
            {doc.fileType && (
              <Badge variant="outline" className={`gap-1 uppercase ${fileTypeColor(doc.fileType)}`}>
                {doc.fileType}
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <DetailRow icon={Hash} label="Nomor Surat" value={doc.documentNumber || "-"} />
            <DetailRow icon={Calendar} label="Tanggal" value={formatDate(doc.date)} />
            <DetailRow icon={User} label="Nama Pemohon" value={doc.applicantName || "-"} />
            <DetailRow icon={FileText} label="NIK" value={doc.applicantNik || "-"} />
            <DetailRow icon={FileText} label="RT/RW" value={doc.rtRw || "-"} />
            <DetailRow icon={Calendar} label="Tahun" value={String(doc.year)} />
            <DetailRow icon={User} label="Diunggah Oleh" value={doc.uploadedBy || "-"} />
            {doc.verifiedBy && <DetailRow icon={CheckCircle2} label="Diverifikasi Oleh" value={doc.verifiedBy} />}
            <DetailRow icon={FileText} label="Ukuran File" value={doc.fileSize || "-"} />
            <DetailRow icon={Calendar} label="Dibuat" value={formatDate(doc.createdAt)} />
            {doc.storageLocation && (
              <DetailRow icon={Folder} label="Lokasi Penyimpanan" value={doc.storageLocation} />
            )}
          </div>

          {doc.description && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Deskripsi</p>
              <p className="text-sm text-foreground bg-muted/40 rounded-lg p-3">{doc.description}</p>
            </div>
          )}

          {doc.tags?.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Tag</p>
              <div className="flex flex-wrap gap-1.5">
                {doc.tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-border">
            {url && (
              <>
                <Button asChild size="sm" className="flex-1 gap-1.5">
                  <a href={url} download><Download className="w-4 h-4" /> Unduh</a>
                </Button>
                <Button asChild variant="outline" size="sm" className="flex-1 gap-1.5">
                  <a href={url} target="_blank" rel="noopener noreferrer"><Eye className="w-4 h-4" /> Lihat File</a>
                </Button>
              </>
            )}
            <Button asChild variant="outline" size="sm" className="flex-1 gap-1.5">
              <Link href={isAdmin ? `/admin/documents` : `/documents/${doc.id}`}>
                <Info className="w-4 h-4" /> {isAdmin ? "Kelola" : "Detail Lengkap"}
              </Link>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function DetailRow({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2 p-2.5 rounded-lg bg-muted/30 border border-border/40">
      <Icon className="w-3.5 h-3.5 text-muted-foreground mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium truncate">{value}</p>
      </div>
    </div>
  )
}

// ─── Document Embed Hook ───────────────────────────────────────────────────────

function useDocumentEmbed(
  doc: ArchiveDocument,
  activeEmbedding: { model: string; dim: number } | null,
  onEmbedSuccess?: (id: string, model?: string, dim?: number) => void
) {
  const { toast } = useToast()
  const [isEmbedding, setIsEmbedding] = useState(false)

  const computeNeedsEmbed = useCallback(() => {
    if (doc.embeddingSkipped) return true
    if (!activeEmbedding) return false
    return needsDocumentReembed(
      {
        hasEmbedding: !doc.embeddingSkipped,
        embeddingSkipped: Boolean(doc.embeddingSkipped),
        embeddingModel: doc.embeddingModel ?? null,
        embeddingDim: doc.embeddingDim ?? null,
      },
      activeEmbedding.model,
      activeEmbedding.dim
    )
  }, [doc.embeddingSkipped, doc.embeddingModel, doc.embeddingDim, activeEmbedding])

  const [skipped, setSkipped] = useState(computeNeedsEmbed)

  useEffect(() => {
    setSkipped(computeNeedsEmbed())
  }, [computeNeedsEmbed])

  const handleEmbed = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (isEmbedding) return
    setIsEmbedding(true)
    try {
      const res = await fetch(`/api/documents/${doc.id}/embed`, { method: "POST" })
      const data = await res.json()
      if (res.ok && data.success) {
        setSkipped(false)
        onEmbedSuccess?.(doc.id, data.model, data.dimensions)
      } else {
        toast({
          variant: "destructive",
          title: "Gagal Mengindeks",
          description: data.error || "Gagal melakukan indeks dokumen.",
        })
      }
    } catch {
      toast({
        variant: "destructive",
        title: "Gagal Mengindeks",
        description: "Tidak dapat terhubung ke server.",
      })
    } finally {
      setIsEmbedding(false)
    }
  }

  const isOutdated = !doc.embeddingSkipped && skipped

  return { isEmbedding, skipped, isOutdated, handleEmbed }
}

// ─── Grid Card ───────────────────────────────────────────────────────────────

export function DocumentGridCard({
  doc,
  onDetail,
  isAdmin = false,
  onDelete,
  deleting = false,
  activeEmbedding = null,
  onEmbedSuccess,
}: {
  doc: ArchiveDocument
  onDetail: (doc: ArchiveDocument) => void
  isAdmin?: boolean
  onDelete?: (id: string) => void
  deleting?: boolean
  activeEmbedding?: { model: string; dim: number } | null
  onEmbedSuccess?: (id: string, model?: string, dim?: number) => void
}) {
  const { isEmbedding, skipped, isOutdated, handleEmbed } = useDocumentEmbed(
    doc,
    activeEmbedding,
    onEmbedSuccess
  )

  const url = fileUrl(doc)
  const FileIcon = fileTypeIcon(doc.fileType)
  const catEntry = ARCHIVE_CATEGORIES.find(
    (c) => c.id === doc.category || c.name === doc.category
  )
  const thumbUrl = (doc as ArchiveDocument & { thumbnailUrl?: string | null }).thumbnailUrl
  const isImage = ["jpg", "jpeg", "png", "gif", "webp"].includes((doc.fileType ?? "").toLowerCase())

  return (
    <Card className="group flex min-w-0 flex-col overflow-hidden rounded-md border border-border/80 bg-card shadow-2xs transition-colors hover:border-slate-300 dark:hover:border-slate-700">
      {/* Thumbnail */}
      <div
        className="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden border-b border-border/50 bg-muted/20 p-2 cursor-pointer select-none"
        onClick={() => onDetail(doc)}
      >
        {thumbUrl || isImage ? (
          <img
            src={thumbUrl || url || undefined}
            alt={doc.title}
            className="max-h-full max-w-full object-contain rounded-sm shadow-xs transition-opacity duration-200"
            loading="lazy"
          />
        ) : (
          <div className="flex h-[90%] w-[78%] flex-col rounded-sm border border-slate-200/90 bg-white p-2.5 shadow-sm transition-transform duration-200 group-hover:-translate-y-0.5">
            <div className="mb-2 flex items-center gap-1.5 border-b border-slate-200 pb-1.5">
              <FileIcon className={`h-3 w-3 ${fileTypeColor(doc.fileType)}`} />
              <div className="h-1 w-2/5 rounded-full bg-slate-200" />
            </div>
            <div className="space-y-1">
              <div className="h-1 w-full rounded bg-slate-200" />
              <div className="h-1 w-5/6 rounded bg-slate-200" />
              <div className="h-1 w-full rounded bg-slate-200" />
              <div className="h-1 w-3/4 rounded bg-slate-200" />
            </div>
            <div className="mt-auto h-7 rounded border border-slate-200 bg-slate-50" />
            <div className="mt-2 space-y-1">
              <div className="h-1 w-full rounded bg-slate-200" />
              <div className="h-1 w-4/5 rounded bg-slate-200" />
            </div>
          </div>
        )}

        {/* Overlay badges – top right */}
        <div className="absolute right-2 top-2 z-10 flex flex-col items-end gap-1">
          {isAdmin && skipped && (
            <span className="rounded-md bg-amber-600 px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm">
              {isOutdated ? "Perlu Re-embed" : "Belum Diindeks"}
            </span>
          )}
          {doc.category && (
            <span className="rounded-md bg-emerald-700/90 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm shadow-sm">
              {catEntry?.name ?? doc.category}
            </span>
          )}
          {doc.status !== "archived" && (
            <span className="rounded-md bg-slate-700/90 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm shadow-sm">
              {statusLabel[doc.status]}
            </span>
          )}
        </div>

        {/* Delete overlay – top left, shown on hover when onDelete provided */}
        {onDelete && (
          <div className="absolute left-2 top-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              size="icon"
              variant="destructive"
              className="h-6 w-6 rounded-md shadow"
              onClick={(e) => {
                e.stopPropagation()
                onDelete(doc.id)
              }}
              disabled={deleting}
              aria-label="Hapus Dokumen"
            >
              {deleting
                ? <Loader2 className="w-3 h-3 animate-spin" />
                : <Trash2 className="w-3 h-3" />}
            </Button>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-3">
        <p className="mb-2 text-[13px] font-semibold leading-snug text-foreground line-clamp-2">
          {doc.documentNumber && (
            <span className="text-primary font-bold">{doc.documentNumber}: </span>
          )}
          {doc.title}
        </p>
        <div className="mb-3 space-y-1 text-[11px] text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <FileText className="h-3 w-3 shrink-0" />
            <span className="truncate">{doc.category || "Dokumen"}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3 w-3 shrink-0" />
            <span>{formatDate(doc.date || doc.createdAt)}</span>
          </div>
        </div>

        {isAdmin && skipped && (
          <Button
            size="sm"
            variant="outline"
            className="mb-2 w-full text-xs h-7 border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 gap-1.5"
            onClick={handleEmbed}
            disabled={isEmbedding}
          >
            {isEmbedding ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            Indeks Sekarang
          </Button>
        )}

        {/* Actions */}
        <div className="mt-auto grid grid-cols-3 overflow-hidden rounded-lg border border-border">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost" size="icon"
                className="h-8 w-full rounded-none border-r border-border text-muted-foreground hover:text-foreground hover:bg-muted/50"
                onClick={() => onDetail(doc)}
                aria-label="Detail Dokumen"
              >
                <Info className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Detail Dokumen</TooltipContent>
          </Tooltip>
          {url ? (
            <>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-full rounded-none border-r border-border text-muted-foreground hover:text-foreground hover:bg-muted/50" asChild>
                    <a href={url} target="_blank" rel="noopener noreferrer" aria-label="Lihat">
                      <Eye className="h-3.5 w-3.5" />
                    </a>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Lihat File</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-full rounded-none text-muted-foreground hover:text-foreground hover:bg-muted/50" asChild>
                    <a href={url} download aria-label="Unduh">
                      <Download className="h-3.5 w-3.5" />
                    </a>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Unduh</TooltipContent>
              </Tooltip>
            </>
          ) : (
            <>
              <Button variant="ghost" size="icon" className="h-8 w-full rounded-none border-r border-border opacity-30" disabled aria-label="Lihat">
                <Eye className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-full rounded-none opacity-30" disabled aria-label="Unduh">
                <Download className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
        </div>
      </div>
    </Card>
  )
}

// ─── List Row (table <tr>) ────────────────────────────────────────────────────

export function DocumentListRow({
  doc,
  onDetail,
  isAdmin = false,
  onDelete,
  deleting = false,
  activeEmbedding = null,
  onEmbedSuccess,
}: {
  doc: ArchiveDocument
  onDetail: (doc: ArchiveDocument) => void
  isAdmin?: boolean
  onDelete?: (id: string) => void
  deleting?: boolean
  activeEmbedding?: { model: string; dim: number } | null
  onEmbedSuccess?: (id: string, model?: string, dim?: number) => void
}) {
  const { isEmbedding, skipped, isOutdated, handleEmbed } = useDocumentEmbed(
    doc,
    activeEmbedding,
    onEmbedSuccess
  )

  const url = fileUrl(doc)
  const FileIcon = fileTypeIcon(doc.fileType)
  const catEntry = ARCHIVE_CATEGORIES.find(
    (c) => c.id === doc.category || c.name === doc.category
  )
  const classCode = doc.classificationCode

  return (
    <tr className="hover:bg-muted/40 transition-colors group border-b border-border/50 last:border-0">
      {/* Classification Code */}
      <td className="py-2.5 px-3 whitespace-nowrap">
        <span className="text-[11px] font-mono font-semibold text-muted-foreground">
          {classCode || catEntry?.code || "-"}
        </span>
      </td>

      {/* Title + applicant name */}
      <td className="py-2.5 px-3 max-w-[260px]">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Link
            href={isAdmin ? "#" : `/documents/${doc.id}`}
            onClick={isAdmin ? (e) => { e.preventDefault(); onDetail(doc) } : undefined}
            className="text-[13px] font-medium hover:text-primary transition-colors line-clamp-1 leading-snug"
          >
            {doc.title}
          </Link>
          {isAdmin && skipped && (
            <span className="rounded-md bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-400">
              {isOutdated ? "Perlu Re-embed" : "Belum Diindeks"}
            </span>
          )}
        </div>
        {doc.applicantName && (
          <p className="text-[11px] text-muted-foreground truncate mt-0.5">{doc.applicantName}</p>
        )}
      </td>

      {/* Category */}
      <td className="py-2.5 px-3 hidden sm:table-cell whitespace-nowrap">
        <span className="inline-flex items-center rounded-md bg-emerald-50 dark:bg-emerald-900/20 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 ring-1 ring-inset ring-emerald-600/20">
          {(catEntry?.name ?? doc.category) || "-"}
        </span>
      </td>

      {/* File Type */}
      <td className="py-2.5 px-3 hidden md:table-cell whitespace-nowrap">
        <div className="flex items-center gap-1.5">
          <span className={`inline-flex items-center justify-center w-6 h-6 rounded ${fileTypeBg(doc.fileType)}`}>
            <FileIcon className={`w-3 h-3 ${fileTypeColor(doc.fileType)}`} />
          </span>
          <span className="text-[11px] uppercase font-mono text-muted-foreground">
            {doc.fileType || "-"}
          </span>
        </div>
      </td>

      {/* Uploaded By */}
      <td className="py-2.5 px-3 hidden lg:table-cell text-[11px] text-muted-foreground whitespace-nowrap">
        {doc.uploadedBy || "-"}
      </td>

      {/* Created At */}
      <td className="py-2.5 px-3 text-[11px] text-muted-foreground whitespace-nowrap text-right">
        {formatDate(doc.createdAt)}
      </td>

      {/* Actions */}
      <td className="py-2.5 px-3">
        <div className={`flex items-center justify-end gap-0.5 ${isEmbedding ? "opacity-100" : "opacity-0 group-hover:opacity-100"} transition-opacity`}>
          {isAdmin && skipped && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 rounded-lg text-amber-600 hover:text-amber-700 hover:bg-amber-500/10"
                  onClick={handleEmbed}
                  disabled={isEmbedding}
                  aria-label="Indeks Sekarang"
                >
                  {isEmbedding ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Indeks Sekarang</TooltipContent>
            </Tooltip>
          )}
          {url && (
            <>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg" asChild>
                    <a href={url} download aria-label="Unduh"><Download className="w-3 h-3" /></a>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Unduh</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg" asChild>
                    <a href={url} target="_blank" rel="noopener noreferrer" aria-label="Lihat"><Eye className="w-3 h-3" /></a>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Lihat File</TooltipContent>
              </Tooltip>
            </>
          )}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg" onClick={() => onDetail(doc)} aria-label="Detail">
                <Info className="w-3 h-3" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Detail Dokumen</TooltipContent>
          </Tooltip>
          {onDelete && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost" size="icon"
                  className="h-7 w-7 rounded-lg text-destructive hover:text-destructive hover:bg-destructive/10"
                  onClick={() => onDelete(doc.id)}
                  disabled={deleting}
                  aria-label="Hapus Dokumen"
                >
                  {deleting
                    ? <Loader2 className="w-3 h-3 animate-spin" />
                    : <Trash2 className="w-3 h-3" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Hapus Dokumen</TooltipContent>
            </Tooltip>
          )}
        </div>
      </td>
    </tr>
  )
}

// ─── Skeleton Loaders ─────────────────────────────────────────────────────────

export function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {Array.from({ length: 10 }).map((_, i) => (
        <Card key={i} className="overflow-hidden animate-pulse">
          <div className="aspect-[3/4] w-full bg-muted" />
          <div className="p-3 space-y-2">
            <div className="h-3.5 bg-muted rounded w-full" />
            <div className="h-3 bg-muted rounded w-2/3" />
            <div className="h-3 bg-muted rounded w-1/2 mt-2" />
          </div>
        </Card>
      ))}
    </div>
  )
}

export function ListSkeleton() {
  return (
    <div className="rounded-md border border-border overflow-hidden bg-card">
      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-muted/50 border-b border-border">
            {["w-16", "w-40", "w-20", "w-16", "w-24", "w-20", "w-20"].map((w, i) => (
              <th key={i} className="py-2.5 px-3">
                <div className={`h-3 bg-muted rounded animate-pulse ${w}`} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 6 }).map((_, i) => (
            <tr key={i} className="border-b border-border/50 animate-pulse">
              <td className="py-3 px-3"><div className="h-3 bg-muted rounded w-14" /></td>
              <td className="py-3 px-3">
                <div className="h-3.5 bg-muted rounded w-3/5 mb-1.5" />
                <div className="h-2.5 bg-muted rounded w-2/5" />
              </td>
              <td className="py-3 px-3 hidden sm:table-cell"><div className="h-5 bg-muted rounded-md w-20" /></td>
              <td className="py-3 px-3 hidden md:table-cell"><div className="h-5 bg-muted rounded w-14" /></td>
              <td className="py-3 px-3 hidden lg:table-cell"><div className="h-3 bg-muted rounded w-24" /></td>
              <td className="py-3 px-3 text-right"><div className="h-3 bg-muted rounded w-20 ml-auto" /></td>
              <td className="py-3 px-3"><div className="h-7 bg-muted rounded w-24 ml-auto" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface DocumentsContentProps {
  isAdmin?: boolean
}

export function DocumentsContent({ isAdmin = false }: DocumentsContentProps) {
  const [documents, setDocuments] = useState<ArchiveDocument[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("all")
  const [year, setYear] = useState("all")
  const [view, setView] = useState<"list" | "grid">("list")
  const [sortKey, setSortKey] = useState<SortKey>("date_desc")
  const [classificationCode, setClassificationCode] = useState("all")
  const [dbCategories, setDbCategories] = useState<Category[]>([])
  const [detailDoc, setDetailDoc] = useState<ArchiveDocument | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [deleting, setDeleting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleteTargetId, setDeleteTargetId] = useState<string>("")
  const [deleteTargetTitle, setDeleteTargetTitle] = useState<string>("")
  const [activeEmbedding, setActiveEmbedding] = useState<{ model: string; dim: number } | null>(null)

  useEffect(() => {
    if (!isAdmin) return
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.settings?.embedding_effective_model) {
          const dim = Number.parseInt(d.settings.embedding_effective_dimensions ?? "0", 10)
          if (dim > 0) {
            setActiveEmbedding({ model: d.settings.embedding_effective_model, dim })
          }
        }
      })
      .catch(() => {})
  }, [isAdmin])

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => { if (d.success) setDbCategories(d.categories) })
      .catch(() => { })
  }, [])

  const allClassificationCodes = useMemo(() => {
    const seen = new Set<string>()
    const codes: { code: string; categoryName: string }[] = []
    for (const cat of dbCategories) {
      for (const cc of cat.classificationCodes ?? []) {
        if (!seen.has(cc.code)) {
          seen.add(cc.code)
          codes.push({ code: cc.code, categoryName: cat.name })
        }
      }
    }
    return codes
  }, [dbCategories])

  const loadDocuments = useCallback(async (overrideSearch?: string) => {
    setLoading(true)
    setError("")
    try {
      const params = new URLSearchParams()
      const q = overrideSearch !== undefined ? overrideSearch : search
      if (q) params.set("search", q)
      if (category !== "all") params.set("category", category)
      if (year !== "all") params.set("year", year)
      const res = await fetch(`/api/documents?${params.toString()}`)
      const contentType = res.headers.get("content-type") ?? ""
      if (!contentType.includes("application/json")) throw new Error("Gagal memuat dokumen")
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error ?? "Gagal memuat dokumen")
      setDocuments(data.documents)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat dokumen")
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, year])

  useEffect(() => { void loadDocuments() }, [loadDocuments])

  useEffect(() => {
    const timeout = setTimeout(() => { void loadDocuments(search) }, 400)
    return () => clearTimeout(timeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const filteredDocuments = useMemo(() => {
    let docs = documents
    if (classificationCode !== "all") {
      docs = docs.filter((d) => d.classificationCode === classificationCode)
    }
    return sortDocuments(docs, sortKey)
  }, [documents, classificationCode, sortKey])

  const years = useMemo(() => {
    const s = new Set(documents.map((d) => String(d.year)))
    return Array.from(s).sort((a, b) => Number(b) - Number(a))
  }, [documents])

  const openDetail = (doc: ArchiveDocument) => { setDetailDoc(doc); setModalOpen(true) }
  const closeDetail = () => { setModalOpen(false); setTimeout(() => setDetailDoc(null), 200) }

  // Toggle column sort: first click = primary direction, second click = reverse
  const handleColSort = (primary: SortKey, reverse?: SortKey) => {
    if (reverse && sortKey === reverse) {
      // If already in reverse, go back to primary (newest first)
      setSortKey(primary)
    } else if (sortKey === primary) {
      // If already primary, toggle to reverse if available, else stay
      setSortKey(reverse || primary)
    } else {
      // New sort - start with primary direction
      setSortKey(primary)
    }
  }

  // Delete or request deletion for a single document
  const handleDelete = useCallback(async (id: string) => {
    const doc = documents.find(d => d.id === id)
    if (!doc) return

    setDeleteTargetId(id)
    setDeleteTargetTitle(doc.title)
    setDeleteDialogOpen(true)
  }, [documents])

  const handleDeleteSuccess = useCallback(() => {
    setDocuments((prev) => prev.filter((d) => d.id !== deleteTargetId))
    void loadDocuments()
  }, [deleteTargetId, loadDocuments])

  const handleEmbedSuccess = useCallback((id: string, model?: string, dim?: number) => {
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              embeddingSkipped: false,
              embeddingModel: model ?? d.embeddingModel,
              embeddingDim: dim ?? d.embeddingDim,
            }
          : d
      )
    )
  }, [])

  // Global delete for admin - delete multiple documents permanently
  const performGlobalDelete = useCallback(async () => {
    if (selectedIds.length === 0) return
    setDeleting(true)
    setConfirmDelete(false)

    try {
      const res = await fetch("/api/admin/global-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds, reason: "Global delete oleh admin" }),
      })
      const data = await res.json()

      if (res.ok && data.success) {
        alert(data.message ?? `Berhasil menghapus ${data.deletedCount} dokumen`)
        // Refresh documents list
        setDocuments((prev) => prev.filter((d) => !selectedIds.includes(d.id)))
        setSelectedIds([])
      } else {
        alert(data.error ?? "Gagal menghapus dokumen")
      }
    } catch (err) {
      alert("Terjadi kesalahan saat menghapus dokumen")
    } finally {
      setDeleting(false)
    }
  }, [selectedIds, loadDocuments])

  // ── Export helpers ────────────────────────────────────────────────────────
  const exportCSV = useCallback(() => {
    const headers = ["Kode", "Judul", "Nomor Dokumen", "Kategori", "Pemohon", "NIK", "RT/RW", "Tahun", "Tanggal", "Jenis File", "Ukuran", "Pengunggah", "Status", "Lokasi Simpan", "Deskripsi"]
    const rows = filteredDocuments.map((d) => [
      d.classificationCode || "",
      d.title,
      d.documentNumber,
      d.category,
      d.applicantName || "",
      d.applicantNik || "",
      d.rtRw || "",
      String(d.year),
      d.date,
      d.fileType,
      d.fileSize,
      d.uploadedBy,
      d.status,
      d.storageLocation,
      d.description?.replace(/[\r\n]+/g, " ") || "",
    ])
    const escape = (s: string) => `"${String(s).replace(/"/g, '""')}"`
    const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\r\n")
    const bom = "\uFEFF"
    const blob = new Blob([bom + csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `arsip-dokumen-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }, [filteredDocuments])

  const exportPrint = useCallback(() => {
    const rows = filteredDocuments.map((d, i) =>
      `<tr>
        <td>${i + 1}</td>
        <td>${d.classificationCode || "-"}</td>
        <td>${d.title}</td>
        <td>${d.documentNumber}</td>
        <td>${d.category}</td>
        <td>${d.applicantName || "-"}</td>
        <td>${d.year}</td>
        <td>${d.date}</td>
        <td>${d.fileType}</td>
        <td>${d.status}</td>
      </tr>`
    ).join("")
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Arsip Dokumen</title>
    <style>
      body { font-family: Arial, sans-serif; font-size: 11px; }
      h2 { text-align:center; margin-bottom: 4px; }
      p.subtitle { text-align:center; color:#555; margin-bottom: 12px; font-size:10px; }
      table { width:100%; border-collapse:collapse; }
      th { background:#1e3a5f; color:#fff; padding:5px 4px; text-align:left; font-size:10px; }
      td { padding:4px; border-bottom:1px solid #ddd; font-size:10px; }
      tr:nth-child(even) td { background:#f5f5f5; }
      @media print { @page { size: landscape; margin: 10mm; } }
    </style></head><body>
    <h2>Daftar Arsip Dokumen Kelurahan</h2>
    <p class="subtitle">Dicetak pada: ${new Date().toLocaleString("id-ID")} &nbsp;|&nbsp; Total: ${filteredDocuments.length} dokumen</p>
    <table>
      <thead><tr><th>#</th><th>Kode</th><th>Judul</th><th>Nomor Dokumen</th><th>Kategori</th><th>Pemohon</th><th>Tahun</th><th>Tanggal</th><th>Jenis</th><th>Status</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></body></html>`
    const win = window.open("", "_blank")
    if (win) { win.document.write(html); win.document.close(); win.focus(); win.print() }
  }, [filteredDocuments])

  return (
    <div className="space-y-4">
      {/* ── Filters ─────────────────────────────────────────────────── */}
      <Card className="p-3 space-y-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Cari dokumen..."
            className="pl-9 h-9 text-sm rounded-md"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="h-8 text-xs rounded-lg min-w-[130px] flex-1 sm:flex-none">
              <Folder className="w-3.5 h-3.5 mr-1 text-muted-foreground" />
              <SelectValue placeholder="Semua Kategori" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Kategori</SelectItem>
              {dbCategories.length > 0
                ? dbCategories.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)
                : ARCHIVE_CATEGORIES.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)
              }
            </SelectContent>
          </Select>

          {allClassificationCodes.length > 0 && (
            <Select value={classificationCode} onValueChange={setClassificationCode}>
              <SelectTrigger className="h-8 text-xs rounded-lg min-w-[130px] flex-1 sm:flex-none">
                <Hash className="w-3.5 h-3.5 mr-1 text-muted-foreground" />
                <SelectValue placeholder="Kode Klasifikasi" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kode</SelectItem>
                {allClassificationCodes.map((cc) => (
                  <SelectItem key={cc.code} value={cc.code}>
                    {cc.code} <span className="text-muted-foreground">({cc.categoryName})</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Select value={year} onValueChange={setYear}>
            <SelectTrigger className="h-8 text-xs rounded-lg min-w-[100px] flex-1 sm:flex-none">
              <Calendar className="w-3.5 h-3.5 mr-1 text-muted-foreground" />
              <SelectValue placeholder="Semua Tahun" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Tahun</SelectItem>
              {years.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </Card>

      {/* ── Toolbar ─────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm text-muted-foreground flex-1">
          {loading ? "Memuat…" : `${filteredDocuments.length} dokumen`}
        </span>

        <Select value={sortKey} onValueChange={(v) => setSortKey(v as SortKey)}>
          <SelectTrigger className="h-8 text-xs rounded-lg w-auto gap-1">
            <ArrowUpDown className="w-3.5 h-3.5 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Tabs value={view} onValueChange={(v) => setView(v as "list" | "grid")}>
          <TabsList className="h-8 p-0.5">
            <TabsTrigger value="list" className="h-7 px-2" aria-label="Tampilan Daftar">
              <List className="w-3.5 h-3.5" />
            </TabsTrigger>
            <TabsTrigger value="grid" className="h-7 px-2" aria-label="Tampilan Grid">
              <LayoutGrid className="w-3.5 h-3.5" />
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 rounded-lg border-border text-xs font-medium
    text-muted-foreground hover:bg-secondary hover:text-foreground
    transition-colors duration-200"
              disabled={filteredDocuments.length === 0}
            >
              <Share2 className="h-3.5 w-3.5" />
              Ekspor
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuLabel className="text-xs text-muted-foreground">Format Ekspor</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-xs gap-2 cursor-pointer" onClick={exportCSV}>
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              CSV / Excel
            </DropdownMenuItem>
            <DropdownMenuItem className="text-xs gap-2 cursor-pointer" onClick={exportPrint}>
              <FileText className="w-3.5 h-3.5 text-blue-600" />
              Cetak / PDF
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* ── Error ───────────────────────────────────────────────────── */}
      {error && (
        <Card className="p-4 border-destructive/40 bg-destructive/5">
          <p className="text-sm text-destructive">{error}</p>
          <Button size="sm" variant="outline" onClick={() => void loadDocuments()} className="mt-2 h-7 text-xs">
            Coba Lagi
          </Button>
        </Card>
      )}

      {/* ── Content ─────────────────────────────────────────────────── */}
      {loading ? (
        view === "grid" ? <GridSkeleton /> : <ListSkeleton />
      ) : filteredDocuments.length === 0 ? (
        <Card className="p-10 flex flex-col items-center justify-center text-center gap-3">
          <div className="w-12 h-12 rounded-md bg-muted flex items-center justify-center">
            <FileText className="w-6 h-6 text-muted-foreground" />
          </div>
          <div>
            <p className="font-medium text-sm">Tidak ada dokumen ditemukan</p>
            <p className="text-xs text-muted-foreground mt-1">Coba ubah filter atau kata kunci pencarian.</p>
          </div>
        </Card>
      ) : view === "grid" ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filteredDocuments.map((doc) => (
            <DocumentGridCard
              key={doc.id}
              doc={doc}
              onDetail={openDetail}
              isAdmin={isAdmin}
              onDelete={handleDelete}
              deleting={deleting}
              activeEmbedding={activeEmbedding}
              onEmbedSuccess={handleEmbedSuccess}
            />
          ))}
        </div>
      ) : (
        /* ── List / Table View ── */
        <div className="rounded-md border border-border overflow-hidden bg-card">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/50 border-b border-border text-[11px] font-semibold text-muted-foreground uppercase tracking-wider select-none">
                <th
                  className="py-2.5 px-3 cursor-pointer hover:bg-muted/80 transition-colors whitespace-nowrap"
                  onClick={() => handleColSort("code_asc")}
                >
                  Kode Klas. <ColSortIcon current={sortKey} a="code_asc" />
                </th>
                <th
                  className="py-2.5 px-3 cursor-pointer hover:bg-muted/80 transition-colors"
                  onClick={() => handleColSort("title_asc", "title_desc")}
                >
                  Judul <ColSortIcon current={sortKey} a="title_asc" b="title_desc" />
                </th>
                <th
                  className="py-2.5 px-3 hidden sm:table-cell cursor-pointer hover:bg-muted/80 transition-colors whitespace-nowrap"
                  onClick={() => handleColSort("category_asc")}
                >
                  Kategori <ColSortIcon current={sortKey} a="category_asc" />
                </th>
                <th className="py-2.5 px-3 hidden md:table-cell whitespace-nowrap">
                  Tipe File
                </th>
                <th className="py-2.5 px-3 hidden lg:table-cell whitespace-nowrap">
                  Diunggah Oleh
                </th>
                <th
                  className="py-2.5 px-3 cursor-pointer hover:bg-muted/80 transition-colors whitespace-nowrap text-right"
                  onClick={() => handleColSort("date_desc", "date_asc")}
                >
                  Dibuat <ColSortIcon current={sortKey} a="date_desc" b="date_asc" />
                </th>
                <th className="py-2.5 px-3 w-28" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50 text-xs">
              {filteredDocuments.map((doc) => (
                <DocumentListRow
                  key={doc.id}
                  doc={doc}
                  onDetail={openDetail}
                  isAdmin={isAdmin}
                  onDelete={handleDelete}
                  deleting={deleting}
                  activeEmbedding={activeEmbedding}
                  onEmbedSuccess={handleEmbedSuccess}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Detail Modal ─────────────────────────────────────────────── */}
      <DocumentDetailModal
        doc={detailDoc}
        open={modalOpen}
        onClose={closeDetail}
        isAdmin={isAdmin}
      />

      {/* ── Delete Dialog ─────────────────────────────────────────────── */}
      <DeleteDocumentDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        documentTitle={deleteTargetTitle}
        documentId={deleteTargetId}
        isAdmin={isAdmin}
        onSuccess={handleDeleteSuccess}
      />

      {/* Global Delete Confirmation Dialog */}
      {confirmDelete && (
        <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="text-destructive">Konfirmasi Penghapusan Global</DialogTitle>
              <DialogDescription>
                Anda akan menghapus permanen {selectedIds.length} dokumen secara global. Tindakan ini tidak dapat dibatalkan.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-4 space-y-2">
              {selectedIds.length <= 5 ? (
                <p className="text-xs text-muted-foreground">
                  {selectedIds.map((id) => `ID: ${id}`).join(", ")}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {selectedIds.length} dokumen akan dihapus
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <Button variant="outline" onClick={() => setConfirmDelete(false)}>
                Batal
              </Button>
              <Button variant="destructive" onClick={performGlobalDelete} disabled={deleting}>
                {deleting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Menghapus...
                  </>
                ) : (
                  "Hapus Permanen"
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}

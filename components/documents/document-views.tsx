"use client"

/** Building blocks shared by the Archive list and the "my documents" list. */
import { useCallback, useEffect, useState } from "react"
import { ArchiveDocument, ARCHIVE_CATEGORIES, formatDate, type SortKey } from "@/lib/document-types"
import { needsDocumentReembed } from "@/lib/embedding-config"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Eye, Download, FileText, Calendar, User, CheckCircle2, Clock,
  RotateCcw, Info, Hash, Folder, ArrowUpDown,
  FileImage, FileSpreadsheet, File,
  ChevronUp, ChevronDown, Loader2, Trash2, Sparkles,
} from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import Link from "next/link"

// ─── Sort ────────────────────────────────────────────────────────────────────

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
              <Link href={`/documents/${doc.id}`}>
                <Info className="w-4 h-4" /> Detail Lengkap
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
  activeEmbedding = null,
  onEmbedSuccess,
}: {
  doc: ArchiveDocument
  onDetail: (doc: ArchiveDocument) => void
  isAdmin?: boolean
  onDelete?: (id: string) => void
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
              aria-label="Hapus Dokumen"
            >
              <Trash2 className="w-3 h-3" />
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
  activeEmbedding = null,
  onEmbedSuccess,
}: {
  doc: ArchiveDocument
  onDetail: (doc: ArchiveDocument) => void
  isAdmin?: boolean
  onDelete?: (id: string) => void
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
            href={`/documents/${doc.id}`}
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
                  aria-label="Hapus Dokumen"
                >
                  <Trash2 className="w-3 h-3" />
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

export function LoadMoreButton({ shown, total, loading, onClick }: {
  shown: number
  total: number
  loading: boolean
  onClick: () => void
}) {
  if (shown >= total) return null
  return (
    <div className="flex justify-center">
      <Button variant="outline" size="sm" className="text-xs gap-1.5" onClick={onClick} disabled={loading}>
        {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
        Muat Lebih Banyak ({shown} dari {total})
      </Button>
    </div>
  )
}

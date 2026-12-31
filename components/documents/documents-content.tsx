"use client"

import { useEffect, useMemo, useState } from "react"
import { ArchiveDocument, ARCHIVE_CATEGORIES, type SortKey } from "@/lib/document-types"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DeleteDocumentDialog } from "@/components/documents/delete-document-dialog"
import {
  ColSortIcon, DocumentDetailModal, DocumentGridCard, DocumentListRow,
  GridSkeleton, ListSkeleton, LoadMoreButton, SORT_OPTIONS,
} from "@/components/documents/document-views"
import { useDocumentList } from "@/components/documents/use-document-list"
import {
  Search, FileText, Calendar, LayoutGrid, List, Hash, Folder, ArrowUpDown,
  FileSpreadsheet, Loader2, Share2,
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface Category { id: string; name: string; code: string; classificationCodes?: { id: string; code: string }[] }

// ─── Main Component ───────────────────────────────────────────────────────────

interface DocumentsContentProps {
  isAdmin?: boolean
}

export function DocumentsContent({ isAdmin = false }: DocumentsContentProps) {
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("all")
  const [year, setYear] = useState("all")
  const [view, setView] = useState<"list" | "grid">("list")
  const [sortKey, setSortKey] = useState<SortKey>("date_desc")
  const [classificationCode, setClassificationCode] = useState("all")
  const {
    documents, total, years, loading, loadingMore, error,
    reload, loadMore, fetchAll, removeDocument, updateDocument,
  } = useDocumentList({ search, category, year, classificationCode, sort: sortKey })
  const [dbCategories, setDbCategories] = useState<Category[]>([])
  const [detailDoc, setDetailDoc] = useState<ArchiveDocument | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [exporting, setExporting] = useState(false)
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
  const handleDelete = (id: string) => {
    const doc = documents.find(d => d.id === id)
    if (!doc) return

    setDeleteTargetId(id)
    setDeleteTargetTitle(doc.title)
    setDeleteDialogOpen(true)
  }

  const handleEmbedSuccess = (id: string, model?: string, dim?: number) =>
    updateDocument(id, {
      embeddingSkipped: false,
      ...(model && { embeddingModel: model }),
      ...(dim && { embeddingDim: dim }),
    })

  // ── Export helpers ────────────────────────────────────────────────────────
  const exportCSV = (docs: ArchiveDocument[]) => {
    const headers = ["Kode", "Judul", "Nomor Dokumen", "Kategori", "Pemohon", "NIK", "RT/RW", "Tahun", "Tanggal", "Jenis File", "Ukuran", "Pengunggah", "Status", "Lokasi Simpan", "Deskripsi"]
    const rows = docs.map((d) => [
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
  }

  const exportPrint = (win: Window, docs: ArchiveDocument[]) => {
    const esc = (value: string) =>
      value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)
    const rows = docs.map((d, i) =>
      `<tr>
        <td>${i + 1}</td>
        <td>${esc(d.classificationCode || "-")}</td>
        <td>${esc(d.title)}</td>
        <td>${esc(d.documentNumber)}</td>
        <td>${esc(d.category)}</td>
        <td>${esc(d.applicantName || "-")}</td>
        <td>${d.year}</td>
        <td>${esc(d.date)}</td>
        <td>${esc(d.fileType)}</td>
        <td>${esc(d.status)}</td>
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
    <p class="subtitle">Dicetak pada: ${new Date().toLocaleString("id-ID")} &nbsp;|&nbsp; Total: ${docs.length} dokumen</p>
    <table>
      <thead><tr><th>#</th><th>Kode</th><th>Judul</th><th>Nomor Dokumen</th><th>Kategori</th><th>Pemohon</th><th>Tahun</th><th>Tanggal</th><th>Jenis</th><th>Status</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></body></html>`
    win.document.write(html)
    win.document.close()
    win.focus()
    win.print()
  }

  const handleExport = async (format: "csv" | "print") => {
    // Open the window during the click; browsers block it after the documents have loaded.
    const win = format === "print" ? window.open("", "_blank") : null
    if (format === "print" && !win) return
    setExporting(true)
    try {
      const docs = await fetchAll()
      if (win) exportPrint(win, docs)
      else exportCSV(docs)
    } catch (err) {
      win?.close()
      alert(err instanceof Error ? err.message : "Gagal mengekspor dokumen")
    } finally {
      setExporting(false)
    }
  }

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
              {years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </Card>

      {/* ── Toolbar ─────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm text-muted-foreground flex-1">
          {loading ? "Memuat…" : `${total} dokumen`}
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
              disabled={exporting || documents.length === 0}
            >
              {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Share2 className="h-3.5 w-3.5" />}
              Ekspor
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuLabel className="text-xs text-muted-foreground">Format Ekspor</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-xs gap-2 cursor-pointer" onClick={() => void handleExport("csv")}>
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              CSV / Excel
            </DropdownMenuItem>
            <DropdownMenuItem className="text-xs gap-2 cursor-pointer" onClick={() => void handleExport("print")}>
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
          <Button size="sm" variant="outline" onClick={() => void reload()} className="mt-2 h-7 text-xs">
            Coba Lagi
          </Button>
        </Card>
      )}

      {/* ── Content ─────────────────────────────────────────────────── */}
      {loading ? (
        view === "grid" ? <GridSkeleton /> : <ListSkeleton />
      ) : documents.length === 0 ? (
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
          {documents.map((doc) => (
            <DocumentGridCard
              key={doc.id}
              doc={doc}
              onDetail={openDetail}
              isAdmin={isAdmin}
              onDelete={handleDelete}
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
              {documents.map((doc) => (
                <DocumentListRow
                  key={doc.id}
                  doc={doc}
                  onDetail={openDetail}
                  isAdmin={isAdmin}
                  onDelete={handleDelete}
                  activeEmbedding={activeEmbedding}
                  onEmbedSuccess={handleEmbedSuccess}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && (
        <LoadMoreButton shown={documents.length} total={total} loading={loadingMore} onClick={() => void loadMore()} />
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
        onSuccess={() => removeDocument(deleteTargetId)}
      />
    </div>
  )
}

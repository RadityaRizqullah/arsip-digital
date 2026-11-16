"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { ArchiveDocument } from "@/lib/document-types"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Input } from "@/components/ui/input"
import {
  Search, UploadCloud, Loader2, LayoutGrid, List, ArrowUpDown, FileText, Eye, Download, Info, Trash2,
} from "lucide-react"
import Link from "next/link"
import {
  fileTypeIcon, fileTypeColor, fileTypeBg, formatDate, fileUrl,
  statusLabel, statusVariant, statusIcon,
  DocumentGridCard, DocumentDetailModal, DocumentListRow,
  GridSkeleton, ColSortIcon,
  type SortKey, SORT_OPTIONS, sortDocuments,
} from "@/components/documents/documents-content"
import { DeleteDocumentDialog } from "@/components/documents/delete-document-dialog"

// ─── My Documents skeleton ────────────────────────────────────────────────────

function MyListSkeleton() {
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
          {Array.from({ length: 5 }).map((_, i) => (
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

export function MyDocumentsContent() {
  const [documents, setDocuments] = useState<ArchiveDocument[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [tab, setTab] = useState("all")
  const [view, setView] = useState<"list" | "grid">("list")
  const [sortKey, setSortKey] = useState<SortKey>("date_desc")
  const [deleting, setDeleting] = useState<string | null>(null)
  const [detailDoc, setDetailDoc] = useState<ArchiveDocument | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleteTargetId, setDeleteTargetId] = useState<string>("")
  const [deleteTargetTitle, setDeleteTargetTitle] = useState<string>("")

  const load = useCallback(async (overrideSearch?: string) => {
    setLoading(true)
    setError("")
    try {
      const params = new URLSearchParams()
      params.set("mine", "1") // filter by current authenticated user
      if (tab !== "all") params.set("status", tab)
      const q = overrideSearch !== undefined ? overrideSearch : search
      if (q) params.set("search", q)
      const res = await fetch(`/api/documents?${params}`)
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
  }, [tab])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    const timeout = setTimeout(() => { void load(search) }, 400)
    return () => clearTimeout(timeout)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const deleteDocument = async (id: string) => {
    const doc = documents.find(d => d.id === id)
    if (!doc) return
    
    setDeleteTargetId(id)
    setDeleteTargetTitle(doc.title)
    setDeleteDialogOpen(true)
  }
  
  const handleDeleteSuccess = useCallback(() => {
    setDocuments((current) => current.filter((doc) => doc.id !== deleteTargetId))
  }, [deleteTargetId])

  const filteredDocuments = useMemo(() => sortDocuments(documents, sortKey), [documents, sortKey])

  const openDetail = (doc: ArchiveDocument) => { setDetailDoc(doc); setModalOpen(true) }
  const closeDetail = () => { setModalOpen(false); setTimeout(() => setDetailDoc(null), 200) }

  const handleColSort = (primary: SortKey, reverse?: SortKey) => {
    setSortKey(reverse && sortKey === primary ? reverse : primary)
  }

  return (
    <div className="space-y-4">
      {/* ── Filters ─────────────────────────────────────────────────── */}
      <Card className="p-3 space-y-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Cari dokumen saya..."
            className="pl-9 h-9 text-sm rounded-md"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="h-8">
            <TabsTrigger value="all" className="text-xs">Semua</TabsTrigger>
            <TabsTrigger value="archived" className="text-xs">Terarsip</TabsTrigger>
            <TabsTrigger value="processing" className="text-xs">Diproses</TabsTrigger>
            <TabsTrigger value="needs_review" className="text-xs">Perlu Review</TabsTrigger>
          </TabsList>
        </Tabs>
      </Card>

      {/* ── Toolbar ─────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs text-muted-foreground flex-1 font-mono">
          {loading ? "Memuat…" : `${filteredDocuments.length} dokumen`}
        </span>

        <Select value={sortKey} onValueChange={(v) => setSortKey(v as SortKey)}>
          <SelectTrigger className="h-8 text-xs rounded-md w-auto gap-1">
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
          <TabsList className="h-8 p-0.5 rounded-md">
            <TabsTrigger value="list" className="h-7 px-2 rounded-sm" aria-label="Tampilan Daftar">
              <List className="w-3.5 h-3.5" />
            </TabsTrigger>
            <TabsTrigger value="grid" className="h-7 px-2 rounded-sm" aria-label="Tampilan Grid">
              <LayoutGrid className="w-3.5 h-3.5" />
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* ── Error ───────────────────────────────────────────────────── */}
      {error && (
        <Card className="p-4 border-destructive/40 bg-destructive/5 rounded-md">
          <p className="text-sm text-destructive">{error}</p>
          <Button size="sm" variant="outline" onClick={() => void load()} className="mt-2 h-7 text-xs rounded-md">
            Coba Lagi
          </Button>
        </Card>
      )}

      {/* ── Content ─────────────────────────────────────────────────── */}
      {loading ? (
        view === "grid" ? <GridSkeleton /> : <MyListSkeleton />
      ) : filteredDocuments.length === 0 ? (
        <Card className="p-10 flex flex-col items-center justify-center text-center gap-3 rounded-md">
          <div className="w-12 h-12 rounded-md bg-muted flex items-center justify-center">
            <UploadCloud className="w-6 h-6 text-muted-foreground" />
          </div>
          <div>
            <p className="font-medium text-sm">Belum ada dokumen</p>
            <p className="text-xs text-muted-foreground mt-1">
              <Link href="/upload" className="text-primary hover:underline">
                Unggah dokumen pertama Anda
              </Link>
            </p>
          </div>
        </Card>
      ) : view === "grid" ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filteredDocuments.map((doc) => (
            <DocumentGridCard
              key={doc.id}
              doc={doc}
              onDetail={openDetail}
              onDelete={deleteDocument}
              deleting={deleting === doc.id}
            />
          ))}
        </div>
      ) : (
        /* ── Table / List View ── */
        <div className="rounded-md border border-border overflow-hidden bg-card shadow-2xs">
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
                <th className="py-2.5 px-3 w-32" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50 text-xs">
              {filteredDocuments.map((doc) => (
                <DocumentListRow
                  key={doc.id}
                  doc={doc}
                  onDetail={openDetail}
                  onDelete={deleteDocument}
                  deleting={deleting === doc.id}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Detail Modal ─────────────────────────────────────────────── */}
      <DocumentDetailModal doc={detailDoc} open={modalOpen} onClose={closeDetail} />

      {/* ── Delete Dialog ─────────────────────────────────────────────── */}
      <DeleteDocumentDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        documentTitle={deleteTargetTitle}
        documentId={deleteTargetId}
        isAdmin={false}
        isOwner={true}
        onSuccess={handleDeleteSuccess}
      />
    </div>
  )
}

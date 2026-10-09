"use client"

import { useState, useMemo } from "react"
import { MOCK_DOCUMENTS, ARCHIVE_CATEGORIES, ArchiveDocument } from "@/lib/mock-data"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Search,
  Filter,
  LayoutGrid,
  List,
  Eye,
  Download,
  FileText,
  Calendar,
  User,
  ShieldCheck,
  Clock,
  CheckCircle2,
  Sparkles,
  Tag,
  ArrowUpDown,
  RotateCcw,
} from "lucide-react"
import Link from "next/link"

export function DocumentsContent() {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [selectedYear, setSelectedYear] = useState<string>("all")
  const [selectedFileType, setSelectedFileType] = useState<string>("all")
  const [statusTab, setStatusTab] = useState<string>("all")
  const [viewMode, setViewMode] = useState<"grid" | "list">("list")
  const [sortBy, setSortBy] = useState<"date_desc" | "date_asc" | "name">("date_desc")

  const filteredDocs = useMemo(() => {
    return MOCK_DOCUMENTS.filter((doc) => {
      // Search match
      const query = searchQuery.toLowerCase()
      const matchesSearch =
        !query ||
        doc.title.toLowerCase().includes(query) ||
        doc.documentNumber.toLowerCase().includes(query) ||
        doc.applicantName.toLowerCase().includes(query) ||
        doc.applicantNik.includes(query) ||
        doc.tags.some((t) => t.toLowerCase().includes(query))

      // Category match
      const matchesCategory =
        selectedCategory === "all" || doc.category.toLowerCase().includes(selectedCategory.toLowerCase())

      // Year match
      const matchesYear = selectedYear === "all" || doc.year.toString() === selectedYear

      // FileType match
      const matchesFileType = selectedFileType === "all" || doc.fileType === selectedFileType

      // Status match
      const matchesStatus = statusTab === "all" || doc.status === statusTab

      return matchesSearch && matchesCategory && matchesYear && matchesFileType && matchesStatus
    }).sort((a, b) => {
      if (sortBy === "name") return a.title.localeCompare(b.title)
      if (sortBy === "date_asc") return a.id.localeCompare(b.id)
      return b.id.localeCompare(a.id)
    })
  }, [searchQuery, selectedCategory, selectedYear, selectedFileType, statusTab, sortBy])

  const handleResetFilters = () => {
    setSearchQuery("")
    setSelectedCategory("all")
    setSelectedYear("all")
    setSelectedFileType("all")
    setStatusTab("all")
  }

  const getStatusBadge = (status: ArchiveDocument["status"]) => {
    switch (status) {
      case "archived":
        return (
          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[11px] gap-1 font-medium">
            <CheckCircle2 className="w-3 h-3" />
            Terarsip
          </Badge>
        )
      case "needs_review":
        return (
          <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/20 text-[11px] gap-1 font-medium">
            <Clock className="w-3 h-3" />
            Perlu Review
          </Badge>
        )
      case "processing":
        return (
          <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20 text-[11px] gap-1 font-medium animate-pulse">
            <Clock className="w-3 h-3" />
            OCR Berjalan
          </Badge>
        )
    }
  }

  return (
    <div className="space-y-4">
      {/* Controls & Filters Bar */}
      <Card className="p-4 rounded-2xl border border-border/80 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search bar */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari berdasarkan judul, nomor surat, nama pemohon, NIK, atau tag..."
              className="pl-9 pr-4 h-10 rounded-xl bg-background border-border text-sm"
            />
          </div>

          {/* View mode & sort */}
          <div className="flex items-center gap-2 self-end md:self-auto">
            <Select value={sortBy} onValueChange={(val: any) => setSortBy(val)}>
              <SelectTrigger className="h-10 text-xs w-36 rounded-xl">
                <ArrowUpDown className="w-3.5 h-3.5 mr-1 text-muted-foreground" />
                <SelectValue placeholder="Urutkan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="date_desc">Terbaru</SelectItem>
                <SelectItem value="date_asc">Terlama</SelectItem>
                <SelectItem value="name">Nama Dokumen</SelectItem>
              </SelectContent>
            </Select>

            <div className="flex items-center bg-muted/60 p-1 rounded-xl border border-border/80">
              <Button
                variant={viewMode === "list" ? "default" : "ghost"}
                size="icon"
                onClick={() => setViewMode("list")}
                className={`h-8 w-8 rounded-lg ${viewMode === "list" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
              >
                <List className="w-4 h-4" />
              </Button>
              <Button
                variant={viewMode === "grid" ? "default" : "ghost"}
                size="icon"
                onClick={() => setViewMode("grid")}
                className={`h-8 w-8 rounded-lg ${viewMode === "grid" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
              >
                <LayoutGrid className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Dropdown Filters & Status Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60">
          <div className="flex flex-wrap items-center gap-2">
            {/* Status Tabs */}
            <Tabs value={statusTab} onValueChange={setStatusTab} className="w-auto">
              <TabsList className="h-9 p-1 rounded-xl bg-muted/70">
                <TabsTrigger value="all" className="text-xs px-3 rounded-lg">Semua</TabsTrigger>
                <TabsTrigger value="archived" className="text-xs px-3 rounded-lg">Terarsip</TabsTrigger>
                <TabsTrigger value="needs_review" className="text-xs px-3 rounded-lg">Perlu Review</TabsTrigger>
                <TabsTrigger value="processing" className="text-xs px-3 rounded-lg">Proses</TabsTrigger>
              </TabsList>
            </Tabs>

            {/* Category Select */}
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="h-9 text-xs w-44 rounded-xl">
                <SelectValue placeholder="Kategori" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kategori</SelectItem>
                {ARCHIVE_CATEGORIES.map((cat) => (
                  <SelectItem key={cat.id} value={cat.name}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Year Select */}
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger className="h-9 text-xs w-28 rounded-xl">
                <SelectValue placeholder="Tahun" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Thn</SelectItem>
                <SelectItem value="2025">2025</SelectItem>
                <SelectItem value="2024">2024</SelectItem>
                <SelectItem value="2023">2023</SelectItem>
              </SelectContent>
            </Select>

            {/* Type Select */}
            <Select value={selectedFileType} onValueChange={setSelectedFileType}>
              <SelectTrigger className="h-9 text-xs w-28 rounded-xl">
                <SelectValue placeholder="Format" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Tipe</SelectItem>
                <SelectItem value="PDF">PDF</SelectItem>
                <SelectItem value="JPG">JPG</SelectItem>
                <SelectItem value="PNG">PNG</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground font-medium">
              Ditemukan <strong className="text-foreground">{filteredDocs.length}</strong> dokumen
            </span>
            {(searchQuery || selectedCategory !== "all" || selectedYear !== "all" || selectedFileType !== "all" || statusTab !== "all") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="w-3 h-3 mr-1" />
                Reset
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Content Rendering: Empty State vs Grid vs List */}
      {filteredDocs.length === 0 ? (
        <Card className="p-12 text-center rounded-2xl border border-dashed border-border/80">
          <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center mx-auto text-muted-foreground mb-3">
            <FileText className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-foreground">Tidak Ada Dokumen yang Cocok</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
            Coba ubah kata kunci pencarian atau sesuaikan kombinasi filter kategori dan tahun.
          </p>
          <Button onClick={handleResetFilters} variant="outline" size="sm" className="mt-4 rounded-xl text-xs">
            Reset Semua Filter
          </Button>
        </Card>
      ) : viewMode === "list" ? (
        /* List View */
        <Card className="p-4 rounded-2xl border border-border/80 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="pb-3 pl-2">Informasi Dokumen</th>
                  <th className="pb-3 hidden md:table-cell">Kategori & Thn</th>
                  <th className="pb-3 hidden lg:table-cell">Pemohon / NIK</th>
                  <th className="pb-3 hidden sm:table-cell">Akurasi OCR</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 pr-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-xs">
                {filteredDocs.map((doc) => (
                  <tr key={doc.id} className="group hover:bg-secondary/40 transition-colors">
                    <td className="py-3.5 pl-2">
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0 group-hover:scale-105 transition-transform mt-0.5">
                          {doc.fileType}
                        </div>
                        <div className="space-y-0.5 max-w-sm">
                          <Link
                            href={`/documents/${doc.id}`}
                            className="font-bold text-foreground hover:text-primary transition-colors line-clamp-1 text-xs sm:text-sm"
                          >
                            {doc.title}
                          </Link>
                          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                            <span className="font-mono">{doc.documentNumber}</span>
                            <span>•</span>
                            <span>{doc.fileSize}</span>
                            <span>•</span>
                            <span>{doc.version}</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 hidden md:table-cell">
                      <span className="bg-muted text-foreground px-2 py-0.5 rounded text-[11px] font-medium block w-max">
                        {doc.category}
                      </span>
                      <span className="text-[10px] text-muted-foreground mt-0.5 block font-mono">
                        Tahun {doc.year}
                      </span>
                    </td>

                    <td className="py-3.5 hidden lg:table-cell">
                      <div className="space-y-0.5">
                        <span className="font-semibold text-foreground block">{doc.applicantName}</span>
                        <span className="text-[10px] text-muted-foreground font-mono block">{doc.applicantNik}</span>
                      </div>
                    </td>

                    <td className="py-3.5 hidden sm:table-cell">
                      <div className="flex items-center gap-1.5">
                        <div className="w-12 bg-muted rounded-full h-1.5 overflow-hidden">
                          <div
                            className="bg-primary h-full rounded-full"
                            style={{ width: `${doc.ocrConfidence}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-foreground">
                          {doc.ocrConfidence}%
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 whitespace-nowrap">
                      {getStatusBadge(doc.status)}
                    </td>

                    <td className="py-3.5 pr-2 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          asChild
                          className="h-8 px-2.5 text-xs text-primary hover:bg-primary/10 rounded-xl"
                        >
                          <Link href={`/documents/${doc.id}`}>
                            <Eye className="w-3.5 h-3.5 mr-1" />
                            Detail
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-foreground rounded-xl"
                          title="Unduh Berkas"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        /* Grid View */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDocs.map((doc) => (
            <Card
              key={doc.id}
              className="p-4 rounded-2xl border border-border/80 shadow-sm hover:shadow-md hover:border-primary/40 transition-all duration-300 flex flex-col justify-between group"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-1 bg-primary/10 text-primary font-bold text-xs rounded-lg">
                      {doc.fileType}
                    </span>
                    <span className="text-[11px] text-muted-foreground font-mono">{doc.fileSize}</span>
                  </div>
                  {getStatusBadge(doc.status)}
                </div>

                <div>
                  <Link
                    href={`/documents/${doc.id}`}
                    className="font-bold text-sm text-foreground group-hover:text-primary transition-colors line-clamp-2 leading-snug"
                  >
                    {doc.title}
                  </Link>
                  <p className="text-[11px] text-muted-foreground font-mono mt-1 line-clamp-1">
                    {doc.documentNumber}
                  </p>
                </div>

                <div className="p-2.5 rounded-xl bg-muted/50 border border-border/50 text-xs space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">Kategori:</span>
                    <span className="font-semibold text-foreground truncate max-w-[140px]">{doc.category}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">Pemohon:</span>
                    <span className="font-semibold text-foreground truncate max-w-[140px]">{doc.applicantName}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">Tanggal:</span>
                    <span className="font-medium text-foreground">{doc.date}</span>
                  </div>
                </div>

                {/* Tags */}
                <div className="flex flex-wrap gap-1">
                  {doc.tags.slice(0, 3).map((tag) => (
                    <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3 mt-3 border-t border-border/60 flex items-center justify-between gap-2">
                <span className="text-[10px] text-muted-foreground font-semibold flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-primary" />
                  OCR {doc.ocrConfidence}%
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="default"
                    size="sm"
                    asChild
                    className="h-7 px-3 text-xs bg-primary text-primary-foreground rounded-lg"
                  >
                    <Link href={`/documents/${doc.id}`}>Detail</Link>
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

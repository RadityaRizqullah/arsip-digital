"use client"

import { useState } from "react"
import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { AdminHeader } from "@/components/admin/admin-header"
import {
  FolderKanban,
  Search,
  Filter,
  Download,
  Trash2,
  Edit,
  Eye,
  CheckCircle2,
  AlertTriangle,
  UploadCloud,
  Layers,
  Calendar,
  FileText,
  Tag,
  Save,
  X,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { MOCK_DOCUMENTS, MOCK_ADMIN_CATEGORIES, type ArchiveDocument } from "@/lib/mock-data"
import { useToast } from "@/hooks/use-toast"
import Link from "next/link"

export default function AdminDocumentsPage() {
  const { toast } = useToast()
  const [documents, setDocuments] = useState<ArchiveDocument[]>(MOCK_DOCUMENTS)
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [selectedYear, setSelectedYear] = useState<string>("all")
  const [selectedStatus, setSelectedStatus] = useState<string>("all")

  // Modal States
  const [editingDoc, setEditingDoc] = useState<ArchiveDocument | null>(null)
  const [viewingDoc, setViewingDoc] = useState<ArchiveDocument | null>(null)
  const [deleteTargetDoc, setDeleteTargetDoc] = useState<ArchiveDocument | null>(null)
  const [softDeleteReason, setSoftDeleteReason] = useState("")

  // Form State for editing
  const [editFormData, setEditFormData] = useState({
    title: "",
    documentNumber: "",
    category: "",
    applicantName: "",
    applicantNik: "",
    rtRw: "",
    date: "",
    year: 2025,
    storageLocation: "",
    description: "",
  })

  // Open Edit Modal
  const handleOpenEdit = (doc: ArchiveDocument) => {
    setEditingDoc(doc)
    setEditFormData({
      title: doc.title,
      documentNumber: doc.documentNumber,
      category: doc.category,
      applicantName: doc.applicantName,
      applicantNik: doc.applicantNik,
      rtRw: doc.rtRw,
      date: doc.date,
      year: doc.year,
      storageLocation: doc.storageLocation || "",
      description: doc.description || "",
    })
  }

  // Save Edit Metadata
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingDoc) return

    setDocuments((prev) =>
      prev.map((item) =>
        item.id === editingDoc.id
          ? {
              ...item,
              ...editFormData,
              version: `v${(parseFloat(item.version.replace("v", "")) + 0.1).toFixed(1)}`,
            }
          : item
      )
    )

    toast({
      title: "Metadata Berhasil Diperbarui",
      description: `Perubahan data untuk "${editFormData.title}" telah disimpan ke pangkalan data.`,
    })
    setEditingDoc(null)
  }

  // Handle Download
  const handleDownload = (doc: ArchiveDocument) => {
    toast({
      title: "Mengunduh Berkas...",
      description: `Arsip ${doc.documentNumber} (${doc.fileType}) sedang diunduh ke komputer Anda.`,
    })
  }

  // Execute Soft Delete
  const handleConfirmSoftDelete = () => {
    if (!deleteTargetDoc) return

    setDocuments((prev) => prev.filter((item) => item.id !== deleteTargetDoc.id))

    toast({
      variant: "destructive",
      title: "Dokumen Dipindahkan ke Tempat Sampah",
      description: `Arsip "${deleteTargetDoc.title}" dipindahkan ke Trash. Anda dapat memulihkannya kapan saja dari menu Tempat Sampah.`,
    })

    setDeleteTargetDoc(null)
    setSoftDeleteReason("")
  }

  // Filter logic
  const filteredDocs = documents.filter((doc) => {
    const matchSearch =
      doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.documentNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.applicantName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.applicantNik.includes(searchQuery)

    const matchCategory =
      selectedCategory === "all" || doc.category === selectedCategory

    const matchYear =
      selectedYear === "all" || doc.year.toString() === selectedYear

    const matchStatus =
      selectedStatus === "all" || doc.status === selectedStatus

    return matchSearch && matchCategory && matchYear && matchStatus
  })

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <AdminSidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <AdminHeader
          title="Kelola Dokumen Arsip"
          description="Pencarian menyeluruh, penyuntingan metadata kearsipan, pengubahan klasifikasi, unduh berkas, dan penghapusan aman."
          badgeText="Document Management"
          actions={
            <Button
              asChild
              className="h-9 text-xs sm:text-sm bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm rounded-xl gap-1.5"
            >
              <Link href="/admin/upload">
                <UploadCloud className="w-4 h-4" />
                + Tambah Arsip Baru
              </Link>
            </Button>
          }
        />

        {/* Filter and Search Bar */}
        <Card className="border border-border/80 shadow-xs bg-card mb-5">
          <CardContent className="p-3 sm:p-4 space-y-3">
            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari berdasarkan judul surat, nomor berkas, nama pemohon, atau NIK..."
                  className="pl-9 pr-4 h-9 bg-background border-border rounded-xl text-xs sm:text-sm"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 shrink-0">
                <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                  <SelectTrigger className="h-9 text-xs rounded-xl bg-background border-border w-full">
                    <SelectValue placeholder="Semua Kategori" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="all">Semua Kategori</SelectItem>
                    {MOCK_ADMIN_CATEGORIES.map((c) => (
                      <SelectItem key={c.id} value={c.name}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={selectedYear} onValueChange={setSelectedYear}>
                  <SelectTrigger className="h-9 text-xs rounded-xl bg-background border-border w-full">
                    <SelectValue placeholder="Tahun" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="all">Semua Tahun</SelectItem>
                    <SelectItem value="2025">2025</SelectItem>
                    <SelectItem value="2024">2024</SelectItem>
                    <SelectItem value="2023">2023</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                  <SelectTrigger className="h-9 text-xs rounded-xl bg-background border-border w-full">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="all">Semua Status</SelectItem>
                    <SelectItem value="archived">Tersimpan</SelectItem>
                    <SelectItem value="processing">Proses OCR</SelectItem>
                    <SelectItem value="needs_review">Perlu Verifikasi</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Active Filter Badges */}
            <div className="flex items-center justify-between pt-2 border-t border-border/60 text-xs text-muted-foreground">
              <div>
                Menampilkan <span className="font-bold text-foreground">{filteredDocs.length}</span> dari{" "}
                <span className="font-medium text-foreground">{documents.length}</span> dokumen
              </div>
              {(searchQuery || selectedCategory !== "all" || selectedYear !== "all" || selectedStatus !== "all") && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("")
                    setSelectedCategory("all")
                    setSelectedYear("all")
                    setSelectedStatus("all")
                  }}
                  className="h-7 text-xs text-destructive hover:bg-destructive/10 p-1"
                >
                  <RefreshCw className="w-3 h-3 mr-1" />
                  Reset Filter
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Documents Table */}
        <Card className="border border-border/80 shadow-xs bg-card">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted/60 text-muted-foreground border-b border-border">
                  <tr>
                    <th className="px-4 py-3 font-semibold">No. & Berkas</th>
                    <th className="px-3 py-3 font-semibold">Nomor Surat / Arsip</th>
                    <th className="px-3 py-3 font-semibold">Kategori</th>
                    <th className="px-3 py-3 font-semibold">Data Pemohon</th>
                    <th className="px-3 py-3 font-semibold">Tanggal</th>
                    <th className="px-3 py-3 font-semibold">Versi</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filteredDocs.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-12 text-center text-muted-foreground">
                        <FolderKanban className="w-8 h-8 mx-auto mb-2 text-muted-foreground/50" />
                        <p className="font-semibold text-foreground">Tidak ada dokumen yang sesuai</p>
                        <p className="text-xs mt-0.5">Coba ubah kata kunci pencarian atau sesuaikan filter Anda.</p>
                      </td>
                    </tr>
                  ) : (
                    filteredDocs.map((doc, idx) => (
                      <tr key={doc.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-start gap-2">
                            <span className="text-muted-foreground font-mono text-[11px] mt-0.5">
                              {idx + 1}.
                            </span>
                            <div>
                              <div className="font-semibold text-foreground max-w-xs truncate" title={doc.title}>
                                {doc.title}
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5">
                                <span className="uppercase font-bold text-[10px] px-1 rounded bg-muted text-foreground">
                                  {doc.fileType}
                                </span>
                                <span>{doc.fileSize}</span>
                                <span>•</span>
                                <span className="truncate max-w-[120px]">{doc.storageLocation}</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <span className="font-mono text-foreground font-medium bg-muted/40 px-2 py-1 rounded">
                            {doc.documentNumber}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <span className="inline-block px-2 py-0.5 rounded bg-secondary text-foreground text-[11px] font-medium max-w-[130px] truncate">
                            {doc.category}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-medium text-foreground">{doc.applicantName}</div>
                          <div className="text-[10px] text-muted-foreground font-mono">
                            NIK: {doc.applicantNik} ({doc.rtRw})
                          </div>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-muted-foreground">
                          {doc.date}
                        </td>
                        <td className="px-3 py-3">
                          <Badge variant="outline" className="font-mono text-[10px] bg-primary/5 text-primary border-primary/20">
                            {doc.version}
                          </Badge>
                        </td>
                        <td className="px-3 py-3">
                          {doc.status === "archived" && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                              <CheckCircle2 className="w-3 h-3" />
                              Tersimpan
                            </span>
                          )}
                          {doc.status === "processing" && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 bg-blue-500/10 px-2 py-0.5 rounded-full border border-blue-500/20">
                              <RefreshCw className="w-3 h-3 animate-spin" />
                              Proses OCR
                            </span>
                          )}
                          {doc.status === "needs_review" && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                              <AlertTriangle className="w-3 h-3" />
                              Perlu Review
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="w-7 h-7 hover:bg-secondary rounded-lg"
                              title="Lihat Detail"
                              onClick={() => setViewingDoc(doc)}
                            >
                              <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="w-7 h-7 hover:bg-secondary rounded-lg"
                              title="Unduh Berkas"
                              onClick={() => handleDownload(doc)}
                            >
                              <Download className="w-3.5 h-3.5 text-muted-foreground" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="w-7 h-7 hover:bg-primary/10 rounded-lg text-primary"
                              title="Edit Metadata"
                              onClick={() => handleOpenEdit(doc)}
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="w-7 h-7 hover:bg-destructive/10 rounded-lg text-destructive"
                              title="Hapus ke Trash"
                              onClick={() => setDeleteTargetDoc(doc)}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Modal 1: Edit Document Metadata Dialog */}
        <Dialog open={!!editingDoc} onOpenChange={(open) => !open && setEditingDoc(null)}>
          <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <Edit className="w-4 h-4 text-primary" />
                Edit Metadata Dokumen Kearsipan
              </DialogTitle>
              <DialogDescription className="text-xs">
                Perbarui data indeks arsip, nama pemohon, kategori, dan lokasi fisik berkas.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSaveEdit} className="space-y-3.5 pt-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Judul / Perihal Surat</Label>
                <Input
                  required
                  value={editFormData.title}
                  onChange={(e) => setEditFormData({ ...editFormData, title: e.target.value })}
                  className="text-xs h-9 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Nomor Surat / Berkas</Label>
                  <Input
                    required
                    value={editFormData.documentNumber}
                    onChange={(e) => setEditFormData({ ...editFormData, documentNumber: e.target.value })}
                    className="text-xs h-9 rounded-xl font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Kategori / Klasifikasi</Label>
                  <Select
                    value={editFormData.category}
                    onValueChange={(val) => setEditFormData({ ...editFormData, category: val })}
                  >
                    <SelectTrigger className="h-9 text-xs rounded-xl">
                      <SelectValue placeholder="Pilih Kategori" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      {MOCK_ADMIN_CATEGORIES.map((cat) => (
                        <SelectItem key={cat.id} value={cat.name}>
                          {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs font-semibold">Nama Pemohon / Instansi</Label>
                  <Input
                    required
                    value={editFormData.applicantName}
                    onChange={(e) => setEditFormData({ ...editFormData, applicantName: e.target.value })}
                    className="text-xs h-9 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">NIK Pemohon</Label>
                  <Input
                    value={editFormData.applicantNik}
                    onChange={(e) => setEditFormData({ ...editFormData, applicantNik: e.target.value })}
                    className="text-xs h-9 rounded-xl font-mono"
                    maxLength={16}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">RT / RW</Label>
                  <Input
                    value={editFormData.rtRw}
                    onChange={(e) => setEditFormData({ ...editFormData, rtRw: e.target.value })}
                    className="text-xs h-9 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Tanggal Surat</Label>
                  <Input
                    value={editFormData.date}
                    onChange={(e) => setEditFormData({ ...editFormData, date: e.target.value })}
                    className="text-xs h-9 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Tahun Arsip</Label>
                  <Input
                    type="number"
                    value={editFormData.year}
                    onChange={(e) => setEditFormData({ ...editFormData, year: parseInt(e.target.value) || 2025 })}
                    className="text-xs h-9 rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Lokasi Rak / Box Fisik</Label>
                <Input
                  value={editFormData.storageLocation}
                  onChange={(e) => setEditFormData({ ...editFormData, storageLocation: e.target.value })}
                  placeholder="Contoh: Rak Digital / 2025 / SKU / 503-042"
                  className="text-xs h-9 rounded-xl font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Deskripsi / Catatan Perubahan</Label>
                <Textarea
                  value={editFormData.description}
                  onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                  rows={2}
                  className="text-xs rounded-xl"
                />
              </div>

              <DialogFooter className="pt-3 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingDoc(null)}
                  className="rounded-xl text-xs"
                >
                  Batal
                </Button>
                <Button type="submit" size="sm" className="bg-primary text-primary-foreground rounded-xl text-xs gap-1.5">
                  <Save className="w-3.5 h-3.5" />
                  Simpan Perubahan Metadata
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Modal 2: View Document Metadata Preview */}
        <Dialog open={!!viewingDoc} onOpenChange={(open) => !open && setViewingDoc(null)}>
          <DialogContent className="sm:max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" />
                Detail Metadata Arsip
              </DialogTitle>
              <DialogDescription className="text-xs">
                Informasi komprehensif dokumen dan hasil ekstraksi OCR
              </DialogDescription>
            </DialogHeader>

            {viewingDoc && (
              <div className="space-y-3 pt-2 text-xs">
                <div className="p-3 bg-muted/40 rounded-xl space-y-2 border border-border/80">
                  <div>
                    <span className="text-[10px] font-semibold text-muted-foreground uppercase">Judul Surat</span>
                    <p className="text-xs font-bold text-foreground">{viewingDoc.title}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border/60">
                    <div>
                      <span className="text-[10px] font-semibold text-muted-foreground uppercase">Nomor Surat</span>
                      <p className="font-mono font-medium text-foreground">{viewingDoc.documentNumber}</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold text-muted-foreground uppercase">Kategori</span>
                      <p className="font-medium text-foreground">{viewingDoc.category}</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 bg-muted/20 rounded-xl border border-border/60">
                    <span className="text-[10px] text-muted-foreground uppercase">Pemohon & NIK</span>
                    <p className="font-semibold text-foreground">{viewingDoc.applicantName}</p>
                    <p className="font-mono text-muted-foreground text-[11px]">{viewingDoc.applicantNik}</p>
                  </div>
                  <div className="p-2.5 bg-muted/20 rounded-xl border border-border/60">
                    <span className="text-[10px] text-muted-foreground uppercase">Wilayah & Tanggal</span>
                    <p className="font-semibold text-foreground">{viewingDoc.rtRw}</p>
                    <p className="text-muted-foreground text-[11px]">{viewingDoc.date}</p>
                  </div>
                </div>

                <div className="p-2.5 bg-muted/20 rounded-xl border border-border/60">
                  <span className="text-[10px] text-muted-foreground uppercase">Lokasi Arsip Digital & Fisik</span>
                  <p className="font-mono text-xs font-medium text-foreground">{viewingDoc.storageLocation}</p>
                </div>

                {viewingDoc.ocrSnippet && (
                  <div className="p-2.5 bg-emerald-500/5 border border-emerald-500/20 rounded-xl">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase">
                        Cuplikan Ekstraksi OCR
                      </span>
                      <Badge variant="outline" className="text-[9px] bg-emerald-500/10 text-emerald-700 border-emerald-500/30">
                        {viewingDoc.ocrConfidence}% Akurasi
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed italic">
                      &quot;{viewingDoc.ocrSnippet}&quot;
                    </p>
                  </div>
                )}

                <DialogFooter className="pt-2 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setViewingDoc(null)}
                    className="rounded-xl text-xs"
                  >
                    Tutup
                  </Button>
                  <Button
                    size="sm"
                    className="bg-primary text-primary-foreground rounded-xl text-xs gap-1.5"
                    onClick={() => {
                      handleDownload(viewingDoc)
                      setViewingDoc(null)
                    }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh Berkas ({viewingDoc.fileType})
                  </Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Modal 3: Soft Delete Confirmation Dialog */}
        <Dialog open={!!deleteTargetDoc} onOpenChange={(open) => !open && setDeleteTargetDoc(null)}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-destructive flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                Pindahkan ke Tempat Sampah?
              </DialogTitle>
              <DialogDescription className="text-xs">
                Dokumen akan dipindahkan ke Trash. Berkas masih dapat dipulihkan kembali oleh Administrator jika diperlukan.
              </DialogDescription>
            </DialogHeader>

            {deleteTargetDoc && (
              <div className="space-y-3 pt-2 text-xs">
                <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-foreground">
                  <p className="font-bold text-xs truncate">{deleteTargetDoc.title}</p>
                  <p className="text-[11px] font-mono text-muted-foreground mt-0.5">
                    {deleteTargetDoc.documentNumber}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Alasan Penghapusan (Opsional):</Label>
                  <Input
                    placeholder="Contoh: Dokumen ganda, salah unggah berkas, permohonan dibatalkan"
                    value={softDeleteReason}
                    onChange={(e) => setSoftDeleteReason(e.target.value)}
                    className="text-xs h-9 rounded-xl"
                  />
                </div>

                <DialogFooter className="pt-2 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setDeleteTargetDoc(null)}
                    className="rounded-xl text-xs"
                  >
                    Batal
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleConfirmSoftDelete}
                    className="rounded-xl text-xs gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Ya, Pindahkan ke Trash
                  </Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </main>
    </div>
  )
}

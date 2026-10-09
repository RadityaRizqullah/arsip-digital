"use client"

import { useState } from "react"
import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { AdminHeader } from "@/components/admin/admin-header"
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ArrowRight,
  RefreshCw,
  FolderTree,
  Building,
  User,
  ShieldAlert,
  Hash,
  MapPin,
  Calendar,
  Layers,
  FileCheck2,
  Trash2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { MOCK_ADMIN_CATEGORIES } from "@/lib/mock-data"
import { useToast } from "@/hooks/use-toast"
import Link from "next/link"

export default function AdminUploadPage() {
  const { toast } = useToast()

  const [file, setFile] = useState<File | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isProcessingOcr, setIsProcessingOcr] = useState(false)
  const [ocrConfidence, setOcrConfidence] = useState<number | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [successSaved, setSuccessSaved] = useState(false)

  // Form Metadata State
  const [formData, setFormData] = useState({
    documentNumber: "",
    title: "",
    category: "",
    applicantName: "",
    applicantNik: "",
    rtRw: "",
    letterDate: new Date().toISOString().split("T")[0],
    archiveYear: "2025",
    classificationType: "Terbuka",
    storageLocation: "Rak Digital / 2025 / REG-01",
    description: "",
    tags: "Arsip 2025, Sukajadi",
  })

  // Simulated File Drop / Selection
  const handleFileSelection = (selectedFile: File) => {
    setFile(selectedFile)
    setIsProcessingOcr(true)
    setOcrConfidence(null)

    // Simulate OCR processing and auto-filling
    setTimeout(() => {
      setIsProcessingOcr(false)
      setOcrConfidence(98.7)

      // Suggest auto-generated metadata from sample file name
      const name = selectedFile.name.replace(/\.[^/.]+$/, "")
      if (!formData.title) {
        setFormData((prev) => ({
          ...prev,
          title: `Surat Keterangan - ${name}`,
          documentNumber: prev.documentNumber || `500/${Math.floor(100 + Math.random() * 900)}/Kel.Sukajadi/II/2025`,
        }))
      }

      toast({
        title: "Pemindaian OCR Selesai",
        description: `Teks dari berkas "${selectedFile.name}" berhasil diekstrak (Akurasi: 98.7%).`,
      })
    }, 1200)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelection(e.dataTransfer.files[0])
    }
  }

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelection(e.target.files[0])
    }
  }

  const handleResetForm = () => {
    setFile(null)
    setOcrConfidence(null)
    setSuccessSaved(false)
    setFormData({
      documentNumber: "",
      title: "",
      category: "",
      applicantName: "",
      applicantNik: "",
      rtRw: "",
      letterDate: new Date().toISOString().split("T")[0],
      archiveYear: "2025",
      classificationType: "Terbuka",
      storageLocation: "Rak Digital / 2025 / REG-01",
      description: "",
      tags: "Arsip 2025, Sukajadi",
    })
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.title || !formData.category) {
      toast({
        variant: "destructive",
        title: "Lengkapi Formulir",
        description: "Mohon isi Judul Dokumen dan Kategori Arsip.",
      })
      return
    }

    setIsSubmitting(true)
    setTimeout(() => {
      setIsSubmitting(false)
      setSuccessSaved(true)
      toast({
        title: "Arsip Baru Berhasil Disimpan",
        description: `Dokumen "${formData.title}" (${formData.documentNumber || "Arsip"}) telah terdaftar di pangkalan data kelurahan.`,
      })
    }, 800)
  }

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <AdminSidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <AdminHeader
          title="Tambah & Unggah Arsip Baru"
          description="Formulir resmi input dokumen fisik ke pangkalan data digital kearsipan dengan ekstraksi OCR otomatis."
          badgeText="Arsip Baru"
          actions={
            <Button
              asChild
              variant="outline"
              className="h-9 text-xs sm:text-sm border-border bg-card rounded-xl gap-1.5"
            >
              <Link href="/admin/documents">
                <FileCheck2 className="w-4 h-4 text-primary" />
                Lihat Seluruh Dokumen
              </Link>
            </Button>
          }
        />

        {successSaved ? (
          <Card className="border border-emerald-500/30 bg-emerald-500/5 p-6 sm:p-8 rounded-2xl text-center max-w-2xl mx-auto shadow-sm">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-600 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <h2 className="text-xl font-bold text-foreground mb-1">
              Arsip Berhasil Didaftarkan!
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground mb-4 max-w-md mx-auto">
              Dokumen <strong className="text-foreground">{formData.title}</strong> telah tersimpan dengan nomor registrasi{" "}
              <span className="font-mono text-primary font-bold">{formData.documentNumber || "500/Kel.Sukajadi/2025"}</span>.
            </p>
            <div className="flex items-center justify-center gap-3">
              <Button
                onClick={handleResetForm}
                className="bg-primary text-primary-foreground text-xs sm:text-sm rounded-xl gap-1.5"
              >
                <UploadCloud className="w-4 h-4" />
                Unggah Dokumen Lain
              </Button>
              <Button
                asChild
                variant="outline"
                className="text-xs sm:text-sm rounded-xl border-border bg-card"
              >
                <Link href="/admin/documents">Kembali ke Daftar Dokumen</Link>
              </Button>
            </div>
          </Card>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Left Col: File Drag & Drop + OCR Status */}
            <div className="lg:col-span-1 space-y-4">
              <Card className="border border-border/80 shadow-xs bg-card">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                    <UploadCloud className="w-4 h-4 text-primary" />
                    Berkas Digital (Scan / Foto)
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Format PDF, JPG, atau PNG (Maks. 50 MB)
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {/* Dropzone */}
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer ${
                      isDragging
                        ? "border-primary bg-primary/10"
                        : file
                        ? "border-emerald-500/40 bg-emerald-500/5"
                        : "border-border hover:border-primary/50 hover:bg-muted/30"
                    }`}
                    onClick={() => document.getElementById("file-upload-input")?.click()}
                  >
                    <input
                      id="file-upload-input"
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      className="hidden"
                      onChange={handleFileInputChange}
                    />

                    {file ? (
                      <div className="space-y-2">
                        <div className="w-12 h-12 rounded-xl bg-emerald-500/20 text-emerald-600 flex items-center justify-center mx-auto">
                          <FileText className="w-6 h-6" />
                        </div>
                        <div className="text-xs font-bold text-foreground truncate max-w-[200px] mx-auto">
                          {file.name}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {(file.size / (1024 * 1024)).toFixed(2)} MB • Klik untuk mengganti
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
                          <UploadCloud className="w-6 h-6" />
                        </div>
                        <div className="text-xs font-semibold text-foreground">
                          Tarik berkas ke sini atau klik untuk memilih
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          PDF, Scan Dokumen, Gambar Surat
                        </p>
                      </div>
                    )}
                  </div>

                  {/* OCR Processing Indicator */}
                  {isProcessingOcr && (
                    <div className="p-3 bg-secondary rounded-xl text-xs space-y-2">
                      <div className="flex items-center justify-between text-muted-foreground">
                        <span className="flex items-center gap-1.5 font-medium text-foreground">
                          <RefreshCw className="w-3.5 h-3.5 animate-spin text-primary" />
                          Memproses AI OCR...
                        </span>
                      </div>
                      <Progress value={65} className="h-1.5 bg-background" />
                    </div>
                  )}

                  {ocrConfidence && (
                    <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5" />
                          Hasil OCR Terbaca
                        </span>
                        <Badge className="bg-emerald-500 text-white text-[10px]">
                          {ocrConfidence}% Akurat
                        </Badge>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        Metadata dokumen berhasil dipindai dan dicocokkan otomatis ke formulir.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Classification Info Box */}
              <Card className="border border-border/80 shadow-xs bg-card">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Pedoman Klasifikasi Kearsipan
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  <div className="flex items-start gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 mt-1 shrink-0"></span>
                    <span><strong>Terbuka:</strong> Dokumen umum yang dapat diakses oleh semua staf loket.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-500 mt-1 shrink-0"></span>
                    <span><strong>Terbatas:</strong> Berkas perorangan yang memuat NIK/SKTM.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-2 h-2 rounded-full bg-destructive mt-1 shrink-0"></span>
                    <span><strong>Rahasia:</strong> Buku Letter C, pertanahan, atau wasiat ahli waris.</span>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right Col: Comprehensive Metadata Form */}
            <div className="lg:col-span-2 space-y-4">
              <Card className="border border-border/80 shadow-xs bg-card">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary" />
                    Metadata & Rincian Arsip
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Lengkapi indeks arsip untuk kemudahan pencarian cepat dan pelacakan riwayat
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Row 1: Title & Category */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold flex items-center justify-between">
                      <span>Perihal / Judul Dokumen <span className="text-destructive">*</span></span>
                      <span className="text-[10px] text-muted-foreground font-normal">Contoh: Surat Keterangan Domisili Usaha PT Cahaya Abadi</span>
                    </Label>
                    <Input
                      required
                      placeholder="Masukkan perihal atau judul lengkap dokumen..."
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className="text-xs h-9 rounded-xl"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">
                        Nomor Surat / Berkas <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        required
                        placeholder="Contoh: 503/042/Kel.Sukajadi/II/2025"
                        value={formData.documentNumber}
                        onChange={(e) => setFormData({ ...formData, documentNumber: e.target.value })}
                        className="text-xs h-9 rounded-xl font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">
                        Kategori Arsip <span className="text-destructive">*</span>
                      </Label>
                      <Select
                        value={formData.category}
                        onValueChange={(val) => setFormData({ ...formData, category: val })}
                      >
                        <SelectTrigger className="h-9 text-xs rounded-xl">
                          <SelectValue placeholder="Pilih Jenis / Kategori Surat" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl">
                          {MOCK_ADMIN_CATEGORIES.map((c) => (
                            <SelectItem key={c.id} value={c.name}>
                              {c.name} ({c.code})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Row 2: Applicant Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label className="text-xs font-semibold">Nama Pemohon / Instansi Pengirim</Label>
                      <Input
                        placeholder="Nama warga pemohon atau instansi..."
                        value={formData.applicantName}
                        onChange={(e) => setFormData({ ...formData, applicantName: e.target.value })}
                        className="text-xs h-9 rounded-xl"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">NIK Pemohon (16 Digit)</Label>
                      <Input
                        placeholder="3273..."
                        value={formData.applicantNik}
                        onChange={(e) => setFormData({ ...formData, applicantNik: e.target.value })}
                        className="text-xs h-9 rounded-xl font-mono"
                        maxLength={16}
                      />
                    </div>
                  </div>

                  {/* Row 3: RT/RW, Date, Year */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Wilayah RT / RW</Label>
                      <Input
                        placeholder="RT 02 / RW 04"
                        value={formData.rtRw}
                        onChange={(e) => setFormData({ ...formData, rtRw: e.target.value })}
                        className="text-xs h-9 rounded-xl"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Tanggal Dokumen</Label>
                      <Input
                        type="date"
                        value={formData.letterDate}
                        onChange={(e) => setFormData({ ...formData, letterDate: e.target.value })}
                        className="text-xs h-9 rounded-xl"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Tahun Arsip</Label>
                      <Select
                        value={formData.archiveYear}
                        onValueChange={(val) => setFormData({ ...formData, archiveYear: val })}
                      >
                        <SelectTrigger className="h-9 text-xs rounded-xl">
                          <SelectValue placeholder="Tahun" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl">
                          <SelectItem value="2026">2026</SelectItem>
                          <SelectItem value="2025">2025</SelectItem>
                          <SelectItem value="2024">2024</SelectItem>
                          <SelectItem value="2023">2023</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Row 4: Classification & Physical Location */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Sifat / Klasifikasi Hak Akses</Label>
                      <Select
                        value={formData.classificationType}
                        onValueChange={(val) => setFormData({ ...formData, classificationType: val })}
                      >
                        <SelectTrigger className="h-9 text-xs rounded-xl">
                          <SelectValue placeholder="Pilih Sifat Berkas" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl">
                          <SelectItem value="Terbuka">Terbuka (Akses Umum Pegawai)</SelectItem>
                          <SelectItem value="Terbatas">Terbatas (Pelayanan & Kasi)</SelectItem>
                          <SelectItem value="Rahasia">Rahasia (Pimpinan / Kearsipan Khusus)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Lokasi Rak / Lemari Fisik</Label>
                      <Input
                        placeholder="Contoh: Rak Digital / 2025 / SKU / Lemari 2"
                        value={formData.storageLocation}
                        onChange={(e) => setFormData({ ...formData, storageLocation: e.target.value })}
                        className="text-xs h-9 rounded-xl font-mono"
                      />
                    </div>
                  </div>

                  {/* Row 5: Tags & Description */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Kata Kunci / Tag Pencarian (Pisahkan dengan koma)</Label>
                    <Input
                      placeholder="Surat Masuk, Bantuan, Domisili..."
                      value={formData.tags}
                      onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                      className="text-xs h-9 rounded-xl"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Keterangan / Ringkasan Berkas</Label>
                    <Textarea
                      placeholder="Tuliskan catatan tambahan mengenai berkas ini..."
                      rows={3}
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      className="text-xs rounded-xl"
                    />
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-border/80">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleResetForm}
                      className="rounded-xl text-xs"
                    >
                      Reset Form
                    </Button>
                    <Button
                      type="submit"
                      disabled={isSubmitting}
                      className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl text-xs sm:text-sm gap-2"
                    >
                      {isSubmitting ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          Menyimpan Arsip...
                        </>
                      ) : (
                        <>
                          <UploadCloud className="w-4 h-4" />
                          Simpan & Daftarkan Arsip
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </form>
        )}
      </main>
    </div>
  )
}

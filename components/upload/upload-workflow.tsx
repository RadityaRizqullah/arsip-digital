"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  UploadCloud,
  FileText,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ScanLine,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  Eye,
  Check,
  ShieldCheck,
  FileCode,
  Layers,
} from "lucide-react"
import Link from "next/link"
import { ARCHIVE_CATEGORIES } from "@/lib/mock-data"

type UploadStep = 1 | 2 | 3 | 4 | 5

export function UploadWorkflow() {
  const [currentStep, setCurrentStep] = useState<UploadStep>(1)
  const [uploadedFile, setUploadedFile] = useState<{
    name: string
    size: string
    type: string
  } | null>({
    name: "SURAT_KETERANGAN_DOMISILI_2025_SCAN.pdf",
    size: "2.4 MB",
    type: "PDF",
  })

  // OCR Processing state
  const [ocrProgress, setOcrProgress] = useState(0)

  // Extracted & Editable Metadata
  const [metadata, setMetadata] = useState({
    title: "Surat Keterangan Domisili Usaha Toko Berkah Jaya",
    documentNumber: "503/089/Kel.Sukajadi/II/2025",
    category: "Surat Ket. Usaha (SKU)",
    year: "2025",
    date: "14 Februari 2025",
    applicantName: "H. Ridwan Kamil",
    applicantNik: "3273011504780003",
    rtRw: "RT 04 / RW 08",
    description: "Surat Keterangan Domisili Usaha untuk pembukaan cabang toko sembako di wilayah Sukajadi.",
    storageLocation: "Rak Digital / 2025 / SKU / 503-089",
    tags: "Domisili Usaha, Toko Berkah Jaya, 2025, RW 08",
  })

  const runOcrSimulation = () => {
    setCurrentStep(2)
    setOcrProgress(0)

    const interval = setInterval(() => {
      setOcrProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval)
          setTimeout(() => {
            setCurrentStep(3)
          }, 400)
          return 100
        }
        return prev + 20
      })
    }, 250)
  }

  const stepsHeader = [
    { num: 1, label: "Upload Berkas", icon: UploadCloud },
    { num: 2, label: "Scanning OCR", icon: ScanLine },
    { num: 3, label: "Saran AI", icon: Sparkles },
    { num: 4, label: "Review Form", icon: FileText },
    { num: 5, label: "Selesai Arsip", icon: CheckCircle2 },
  ]

  return (
    <div className="space-y-6">
      {/* 5-Step Process Indicator */}
      <Card className="p-4 sm:p-5 rounded-2xl border border-border/80 shadow-sm bg-card">
        <div className="flex items-center justify-between overflow-x-auto pb-1 gap-2">
          {stepsHeader.map((step, idx) => {
            const Icon = step.icon
            const isCompleted = currentStep > step.num
            const isCurrent = currentStep === step.num

            return (
              <div key={step.num} className="flex items-center gap-2 shrink-0">
                <div
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-300 ${
                    isCurrent
                      ? "bg-primary text-primary-foreground shadow-sm shadow-primary/30"
                      : isCompleted
                      ? "bg-emerald-500/10 text-emerald-600"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-lg flex items-center justify-center text-[11px] font-bold ${
                      isCurrent
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : isCompleted
                        ? "bg-emerald-600 text-white"
                        : "bg-muted-foreground/20 text-muted-foreground"
                    }`}
                  >
                    {isCompleted ? <Check className="w-3 h-3" /> : step.num}
                  </div>
                  <span>{step.label}</span>
                </div>

                {idx < stepsHeader.length - 1 && (
                  <div
                    className={`w-4 sm:w-8 h-0.5 rounded transition-colors ${
                      isCompleted ? "bg-emerald-500" : "bg-border"
                    }`}
                  />
                )}
              </div>
            )
          })}
        </div>
      </Card>

      {/* STEP 1: UPLOAD BERKAS */}
      {currentStep === 1 && (
        <Card className="p-6 sm:p-8 rounded-2xl border border-border/80 shadow-sm space-y-6 animate-slide-in-up">
          <div className="text-center max-w-lg mx-auto space-y-2">
            <h2 className="text-xl font-bold text-foreground">Unggah Dokumen Arsip</h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Tarik & letakkan berkas scan atau dokumen resmi kelurahan berformat PDF, JPG, atau PNG.
            </p>
          </div>

          {/* Drag & Drop Area */}
          <div className="border-2 border-dashed border-primary/30 hover:border-primary/70 bg-primary/5 hover:bg-primary/10 transition-colors p-8 rounded-2xl text-center cursor-pointer max-w-xl mx-auto space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto shadow-sm">
              <UploadCloud className="w-7 h-7" />
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">
                Klik untuk memilih berkas atau geser ke sini
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Mendukung PDF, JPG, PNG (Maks. 25 MB per dokumen)
              </p>
            </div>
          </div>

          {/* Sample Selected File */}
          {uploadedFile && (
            <div className="max-w-xl mx-auto p-4 rounded-xl border border-border/80 bg-muted/40 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-bold text-xs">
                  {uploadedFile.type}
                </div>
                <div>
                  <p className="text-xs font-bold text-foreground">{uploadedFile.name}</p>
                  <p className="text-[11px] text-muted-foreground">{uploadedFile.size} • Siap diproses OCR</p>
                </div>
              </div>
              <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs">
                Terpilih
              </Badge>
            </div>
          )}

          <div className="flex items-center justify-center gap-3 pt-2">
            <Button
              onClick={runOcrSimulation}
              className="h-10 px-6 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs sm:text-sm gap-2 shadow-lg shadow-primary/20"
            >
              <Sparkles className="w-4 h-4" />
              Mulai Ekstraksi OCR Otomatis
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 2: OCR SCANNING ANIMATION */}
      {currentStep === 2 && (
        <Card className="p-10 rounded-2xl border border-primary/20 shadow-lg text-center max-w-lg mx-auto space-y-5 animate-slide-in-up">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto animate-pulse">
            <ScanLine className="w-8 h-8" />
          </div>

          <div className="space-y-1">
            <h3 className="text-lg font-bold text-foreground">Memproses Optical Character Recognition (OCR)...</h3>
            <p className="text-xs text-muted-foreground">
              Membaca teks kop surat, nomor registrasi, nama warga, dan stempel digital.
            </p>
          </div>

          <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
            <div
              className="bg-primary h-full rounded-full transition-all duration-300"
              style={{ width: `${ocrProgress}%` }}
            />
          </div>

          <div className="text-xs font-mono font-bold text-primary">
            {ocrProgress}% - Mengekstrak entitas metadata kelurahan...
          </div>
        </Card>
      )}

      {/* STEP 3: METADATA SUGGESTIONS BY AI */}
      {currentStep === 3 && (
        <Card className="p-6 rounded-2xl border border-primary/30 shadow-md space-y-5 animate-slide-in-up">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/70 pb-4">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">Saran Metadata Hasil OCR AI</h3>
                <p className="text-xs text-muted-foreground">
                  Data berikut otomatis terdeteksi dengan tingkat akurasi <strong>98.4%</strong>.
                </p>
              </div>
            </div>

            <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs self-start sm:self-auto">
              <ShieldCheck className="w-3.5 h-3.5 mr-1" />
              Teks Sah Terdeteksi
            </Badge>
          </div>

          {/* OCR Result Highlights */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
              <span className="text-[11px] text-muted-foreground font-semibold">Nomor Surat Terdeteksi:</span>
              <p className="font-mono font-bold text-foreground mt-0.5 text-sm">{metadata.documentNumber}</p>
            </div>
            <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
              <span className="text-[11px] text-muted-foreground font-semibold">Kategori Terklasifikasi:</span>
              <p className="font-bold text-primary mt-0.5 text-sm">{metadata.category}</p>
            </div>
            <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
              <span className="text-[11px] text-muted-foreground font-semibold">Nama Pemohon:</span>
              <p className="font-bold text-foreground mt-0.5 text-sm">{metadata.applicantName}</p>
            </div>
            <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
              <span className="text-[11px] text-muted-foreground font-semibold">NIK Terdeteksi:</span>
              <p className="font-mono font-bold text-foreground mt-0.5 text-sm">{metadata.applicantNik}</p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 text-xs font-mono text-muted-foreground">
            <p className="text-[11px] font-bold text-primary mb-1">Cuplikan Teks OCR Asli:</p>
            &ldquo;PEMERINTAH KOTA BANDUNG - KECAMATAN SUKAJADI - KELURAHAN SUKAJADI. Menerangkan bahwa nama H. Ridwan Kamil (NIK: 3273011504780003) RT 04 RW 08 bermaksud membuka usaha Toko Berkah Jaya...&rdquo;
          </div>

          <div className="flex items-center justify-between pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentStep(1)}
              className="text-xs rounded-xl"
            >
              <ArrowLeft className="w-3.5 h-3.5 mr-1" />
              Upload Ulang
            </Button>

            <Button
              onClick={() => setCurrentStep(4)}
              className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold gap-1.5"
            >
              Periksa & Edit Metadata
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 4: REVIEW & EDIT METADATA FORM */}
      {currentStep === 4 && (
        <Card className="p-6 rounded-2xl border border-border/80 shadow-sm space-y-5 animate-slide-in-up">
          <div className="flex items-center justify-between border-b border-border/70 pb-3">
            <div>
              <h3 className="text-base font-bold text-foreground">Review & Konfirmasi Metadata</h3>
              <p className="text-xs text-muted-foreground">
                Periksa kembali kelengkapan formulir sebelum berkas resmi diarsipkan.
              </p>
            </div>
            <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20 text-xs">
              Tahap Review
            </Badge>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              setCurrentStep(5)
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs font-semibold">Judul / Nama Dokumen Arsip</Label>
                <Input
                  value={metadata.title}
                  onChange={(e) => setMetadata({ ...metadata, title: e.target.value })}
                  className="rounded-xl text-xs sm:text-sm bg-background"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Nomor Surat Kelurahan</Label>
                <Input
                  value={metadata.documentNumber}
                  onChange={(e) => setMetadata({ ...metadata, documentNumber: e.target.value })}
                  className="rounded-xl font-mono text-xs sm:text-sm bg-background"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Kategori Pelayanan</Label>
                <Select
                  value={metadata.category}
                  onValueChange={(val) => setMetadata({ ...metadata, category: val })}
                >
                  <SelectTrigger className="rounded-xl text-xs sm:text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ARCHIVE_CATEGORIES.map((cat) => (
                      <SelectItem key={cat.id} value={cat.name}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Nama Warga / Pemohon</Label>
                <Input
                  value={metadata.applicantName}
                  onChange={(e) => setMetadata({ ...metadata, applicantName: e.target.value })}
                  className="rounded-xl text-xs sm:text-sm bg-background"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">NIK Pemohon (16 Digit)</Label>
                <Input
                  value={metadata.applicantNik}
                  onChange={(e) => setMetadata({ ...metadata, applicantNik: e.target.value })}
                  className="rounded-xl font-mono text-xs sm:text-sm bg-background"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Wilayah RT / RW</Label>
                <Input
                  value={metadata.rtRw}
                  onChange={(e) => setMetadata({ ...metadata, rtRw: e.target.value })}
                  className="rounded-xl text-xs sm:text-sm bg-background"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Tanggal Surat & Tahun</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    value={metadata.date}
                    onChange={(e) => setMetadata({ ...metadata, date: e.target.value })}
                    className="rounded-xl text-xs bg-background"
                  />
                  <Input
                    value={metadata.year}
                    onChange={(e) => setMetadata({ ...metadata, year: e.target.value })}
                    className="rounded-xl text-xs bg-background"
                  />
                </div>
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs font-semibold">Keterangan / Keperluan Surat</Label>
                <Textarea
                  value={metadata.description}
                  onChange={(e) => setMetadata({ ...metadata, description: e.target.value })}
                  rows={2}
                  className="rounded-xl text-xs sm:text-sm bg-background resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-border/70">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCurrentStep(3)}
                className="text-xs rounded-xl"
              >
                <ArrowLeft className="w-3.5 h-3.5 mr-1" />
                Kembali ke Saran AI
              </Button>

              <Button
                type="submit"
                className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold gap-1.5 shadow-md"
              >
                <CheckCircle2 className="w-4 h-4" />
                Simpan & Masukkan ke Arsip
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* STEP 5: ARSIP BERHASIL DISIMPAN */}
      {currentStep === 5 && (
        <Card className="p-8 sm:p-10 rounded-3xl border border-emerald-500/30 bg-gradient-to-b from-card via-card to-emerald-500/5 shadow-xl text-center max-w-xl mx-auto space-y-5 animate-slide-in-up">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto shadow-sm ring-4 ring-emerald-500/20">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold text-foreground">Dokumen Berhasil Diarsipkan!</h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Dokumen telah resmi bernomor dan tersinkronisasi ke katalog E-Arsip Kelurahan Sukajadi.
            </p>
          </div>

          {/* Document Summary Card */}
          <div className="p-4 rounded-2xl bg-muted/40 border border-border/70 text-left text-xs space-y-2">
            <div className="flex justify-between items-center pb-2 border-b border-border/60">
              <span className="font-semibold text-foreground">{metadata.title}</span>
              <Badge className="bg-emerald-600 text-white text-[10px]">v1.0 Terarsip</Badge>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
              <div>No: <strong className="text-foreground font-mono">{metadata.documentNumber}</strong></div>
              <div>Pemohon: <strong className="text-foreground">{metadata.applicantName}</strong></div>
              <div>Kategori: <span className="text-foreground">{metadata.category}</span></div>
              <div>Lokasi: <span className="text-primary font-mono">{metadata.storageLocation}</span></div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              asChild
              className="w-full sm:w-auto rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold gap-1.5"
            >
              <Link href="/documents">
                <Eye className="w-4 h-4" />
                Lihat di Dokumen Arsip
              </Link>
            </Button>

            <Button
              onClick={() => {
                setCurrentStep(1)
              }}
              variant="outline"
              className="w-full sm:w-auto rounded-xl text-xs gap-1.5 bg-card"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Unggah Berkas Lainnya
            </Button>
          </div>
        </Card>
      )}
    </div>
  )
}

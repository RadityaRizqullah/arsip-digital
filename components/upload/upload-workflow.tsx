"use client"

import { useState, useRef, useCallback } from "react"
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
  Check,
  ShieldCheck,
  Loader2,
  X,
} from "lucide-react"
import Link from "next/link"
import { ARCHIVE_CATEGORIES } from "@/lib/document-types"

type UploadStep = 1 | 2 | 3 | 4 | 5

const EMPTY_METADATA = {
  title: "",
  documentNumber: "",
  category: "",
  year: new Date().getFullYear().toString(),
  date: "",
  applicantName: "",
  applicantNik: "",
  rtRw: "",
  description: "",
  storageLocation: "",
  tags: "",
}

export function UploadWorkflow() {
  const [currentStep, setCurrentStep] = useState<UploadStep>(1)
  const [uploadedFile, setUploadedFile] = useState<{
    name: string
    size: string
    type: string
    rawFile?: File
  } | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [ocrProgress, setOcrProgress] = useState(0)
  const [ocrText, setOcrText] = useState("")
  const [ocrEngine, setOcrEngine] = useState<string | null>(null)
  const [ocrError, setOcrError] = useState<string | null>(null)

  const [metadata, setMetadata] = useState({ ...EMPTY_METADATA })
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)

  const [saveLoading, setSaveLoading] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [savedDocId, setSavedDocId] = useState<string | null>(null)

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const handleFileSelect = (file: File) => {
    const ext = file.name.split(".").pop()?.toUpperCase() ?? ""
    const knownTypes = ["PDF", "JPG", "JPEG", "PNG"]
    if (!knownTypes.includes(ext) || file.size > 20 * 1024 * 1024) {
      setSaveError("Gunakan file PDF, JPG, atau PNG dengan ukuran maksimal 20MB.")
      return
    }
    setUploadedFile({
      name: file.name,
      size: formatFileSize(file.size),
      type: ext === "JPEG" ? "JPG" : ext,
      rawFile: file,
    })
    setMetadata({ ...EMPTY_METADATA })
    setSavedDocId(null)
    setSaveError(null)
    setAiError(null)
    setOcrError(null)
    setOcrEngine(null)
  }

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFileSelect(file)
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const runOcrAndProceed = async () => {
    if (!uploadedFile?.rawFile) return
    setCurrentStep(2)
    setOcrProgress(10)
    setAiError(null)
    setOcrError(null)
    setOcrEngine(null)

    const form = new FormData()
    form.append("file", uploadedFile.rawFile, uploadedFile.name)

    let extractedText = ""
    try {
      setOcrProgress(30)
      const res = await fetch("/api/ocr", {
        method: "POST",
        body: form,
      })
      setOcrProgress(80)
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error ?? "OCR service error")
      }
      extractedText = (data.text as string) ?? ""
      setOcrEngine((data.ocrEngine as string) ?? null)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setOcrError(msg)
      setOcrProgress(100)
      setTimeout(() => {
        setCurrentStep(3)
        if (extractedText) fetchAiSuggestions(extractedText)
      }, 400)
      return
    }

    setOcrText(extractedText)
    setOcrProgress(100)
    setTimeout(() => {
      setCurrentStep(3)
      fetchAiSuggestions(extractedText)
    }, 400)
  }

  const fetchAiSuggestions = async (text: string) => {
    setAiLoading(true)
    setAiError(null)
    try {
      const res = await fetch("/api/ai-suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ocrText: text }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error ?? "AI suggestion failed")
      }
      setMetadata({
        title: data.metadata.title ?? "",
        documentNumber: data.metadata.documentNumber ?? "",
        category: data.metadata.category ?? "",
        year: data.metadata.year ?? new Date().getFullYear().toString(),
        date: data.metadata.date ?? "",
        applicantName: data.metadata.applicantName ?? "",
        applicantNik: data.metadata.applicantNik ?? "",
        rtRw: data.metadata.rtRw ?? "",
        description: data.metadata.description ?? "",
        storageLocation: data.metadata.storageLocation ?? "",
        tags: data.metadata.tags ?? "",
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setAiError(msg)
    } finally {
      setAiLoading(false)
    }
  }

  const handleSaveDocument = async () => {
    if (!uploadedFile?.rawFile) {
      setSaveError("Pilih file dokumen terlebih dahulu.")
      return
    }
    if (!metadata.title.trim() || !metadata.applicantName.trim() || !metadata.category || !metadata.year.trim()) {
      setSaveError("Judul, nama pemohon, kategori, dan tahun wajib diisi.")
      return
    }

    setSaveLoading(true)
    setSaveError(null)
    try {
      const formData = new FormData()
      formData.append("file", uploadedFile.rawFile)
      const uploadRes = await fetch("/api/upload", { method: "POST", body: formData })
      const uploadData = await uploadRes.json()
      if (!uploadRes.ok || !uploadData.success) {
        throw new Error(uploadData.error ?? "Gagal menyimpan file")
      }

      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: metadata.title,
          documentNumber: metadata.documentNumber,
          category: metadata.category,
          year: metadata.year,
          date: metadata.date,
          fileType: uploadData.fileType,
          fileSize: uploadData.fileSize,
          fileUrl: `/api/files/${encodeURIComponent(uploadData.filename)}`,
          storagePath: uploadData.filename,
          uploadedBy: "sistem",
          applicantName: metadata.applicantName,
          applicantNik: metadata.applicantNik,
          rtRw: metadata.rtRw,
          description: metadata.description,
          tags: metadata.tags,
          ocrSnippet: ocrText.slice(0, 300),
          ocrFullText: ocrText,
          storageLocation: metadata.storageLocation,
          ocrConfidence: 0,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error ?? "Gagal menyimpan metadata dokumen")
      }
      setSavedDocId(data.id)
      setCurrentStep(5)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setSaveError(msg)
    } finally {
      setSaveLoading(false)
    }
  }

  const handleReset = () => {
    setCurrentStep(1)
    setUploadedFile(null)
    setOcrProgress(0)
    setOcrText("")
    setOcrEngine(null)
    setOcrError(null)
    setMetadata({ ...EMPTY_METADATA })
    setAiLoading(false)
    setAiError(null)
    setSaveLoading(false)
    setSaveError(null)
    setSavedDocId(null)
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
                  <div className="w-4 h-px bg-border/60 shrink-0" />
                )}
              </div>
            )
          })}
        </div>
      </Card>

      {/* STEP 1: UPLOAD FILE */}
      {currentStep === 1 && (
        <Card className="p-6 rounded-2xl border border-border/80 shadow-sm space-y-5 animate-slide-in-up">
          <div className="flex items-center gap-3 border-b border-border/70 pb-4">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">Upload Berkas Dokumen</h3>
              <p className="text-xs text-muted-foreground">
                Upload PDF, JPG, atau PNG untuk diproses OCR dan diarsipkan.
              </p>
            </div>
          </div>

          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => fileInputRef.current?.click()}
            className={`relative border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all duration-200 ${
              isDragging
                ? "border-primary bg-primary/5"
                : uploadedFile
                ? "border-emerald-500/50 bg-emerald-500/5"
                : "border-border/60 hover:border-primary/40 hover:bg-muted/30"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) handleFileSelect(file)
              }}
            />
            {uploadedFile ? (
              <div className="space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto">
                  <FileText className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-foreground">{uploadedFile.name}</p>
                <p className="text-xs text-muted-foreground">
                  {uploadedFile.size} · {uploadedFile.type}
                </p>
                <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[10px]">
                  <Check className="w-3 h-3 mr-1" />
                  Siap diproses
                </Badge>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-muted text-muted-foreground flex items-center justify-center mx-auto">
                  <UploadCloud className="w-7 h-7" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Seret & lepas berkas di sini
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    atau klik untuk memilih · PDF, DOCX, XLSX, JPG, PNG · Maks. 30 MB
                  </p>
                </div>
              </div>
            )}
          </div>

          {uploadedFile && (
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setUploadedFile(null)}
                className="text-xs rounded-xl"
              >
                <X className="w-3.5 h-3.5 mr-1" />
                Ganti Berkas
              </Button>
              <Button
                onClick={runOcrAndProceed}
                className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold gap-1.5"
              >
                <ScanLine className="w-3.5 h-3.5" />
                Mulai Scanning OCR
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          )}

          {!uploadedFile && (
            <div className="flex justify-center pt-2">
              <Button
                onClick={() => fileInputRef.current?.click()}
                className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold gap-1.5"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                Pilih Berkas
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* STEP 2: OCR SCANNING */}
      {currentStep === 2 && (
        <Card className="p-8 rounded-2xl border border-primary/20 shadow-md space-y-5 text-center animate-slide-in-up">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto animate-pulse">
            <ScanLine className="w-8 h-8" />
          </div>

          <div className="space-y-1">
            <h3 className="text-lg font-bold text-foreground">
              Memproses Dokumen &amp; Ekstraksi Teks...
            </h3>
            <p className="text-xs text-muted-foreground">
              {ocrProgress < 30
                ? "Mengirim berkas ke OCR pipeline..."
                : ocrProgress < 80
                ? "Membaca teks, nomor registrasi, nama warga, dan metadata..."
                : "Menyiapkan hasil ekstraksi untuk analisis AI..."}
            </p>
          </div>

          <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
            <div
              className="bg-primary h-full rounded-full transition-all duration-500"
              style={{ width: `${ocrProgress}%` }}
            />
          </div>

          <div className="text-xs font-mono font-bold text-primary">
            {ocrProgress}%
          </div>
        </Card>
      )}

      {/* STEP 3: AI SUGGESTIONS */}
      {currentStep === 3 && (
        <Card className="p-6 rounded-2xl border border-primary/30 shadow-md space-y-5 animate-slide-in-up">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/70 pb-4">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">Saran Metadata AI</h3>
                <p className="text-xs text-muted-foreground">
                  {aiLoading
                    ? "AI sedang menganalisis teks OCR..."
                    : aiError
                    ? "Gagal mendapatkan saran AI"
                    : "Data otomatis terdeteksi dari teks OCR."}
                </p>
              </div>
            </div>

            {!aiLoading && !aiError && (
              <Badge
                variant="outline"
                className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs self-start sm:self-auto"
              >
                <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                Teks Sah Terdeteksi
              </Badge>
            )}

            {aiLoading && (
              <Badge
                variant="outline"
                className="bg-primary/10 text-primary border-primary/20 text-xs self-start sm:self-auto"
              >
                <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                Menganalisis...
              </Badge>
            )}
          </div>

          {aiLoading && (
            <div className="flex flex-col items-center gap-4 py-8">
              <Loader2 className="w-10 h-10 text-primary animate-spin" />
              <p className="text-sm text-muted-foreground">
                Model AI sedang mengekstrak metadata dari dokumen...
              </p>
            </div>
          )}

          {aiError && !aiLoading && (
            <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-4 text-sm text-destructive space-y-2">
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="w-4 h-4" />
                Saran AI Gagal
              </div>
              <p className="text-xs">{aiError}</p>
              <p className="text-xs text-muted-foreground">
                Anda tetap dapat mengisi metadata secara manual di langkah berikutnya.
              </p>
            </div>
          )}

          {!aiLoading && !aiError && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
                <span className="text-[11px] text-muted-foreground font-semibold">
                  Nomor Surat Terdeteksi:
                </span>
                <p className="font-mono font-bold text-foreground mt-0.5 text-sm">
                  {metadata.documentNumber || "—"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
                <span className="text-[11px] text-muted-foreground font-semibold">
                  Kategori Terklasifikasi:
                </span>
                <p className="font-bold text-primary mt-0.5 text-sm">
                  {metadata.category || "—"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
                <span className="text-[11px] text-muted-foreground font-semibold">
                  Nama Pemohon:
                </span>
                <p className="font-bold text-foreground mt-0.5 text-sm">
                  {metadata.applicantName || "—"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
                <span className="text-[11px] text-muted-foreground font-semibold">
                  NIK Terdeteksi:
                </span>
                <p className="font-mono font-bold text-foreground mt-0.5 text-sm">
                  {metadata.applicantNik || "—"}
                </p>
              </div>
            </div>
          )}

          {!aiLoading && ocrError && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 text-xs text-amber-700 space-y-1">
              <p className="font-semibold">Peringatan OCR Service</p>
              <p>{ocrError}</p>
              <p className="text-muted-foreground">
                Pastikan OCR service berjalan:{" "}
                <code className="font-mono bg-muted px-1 rounded">
                  python python/ocr_service.py
                </code>
              </p>
            </div>
          )}

          {!aiLoading && ocrText && (
            <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 text-xs font-mono text-muted-foreground space-y-2">
              <div className="flex items-center gap-2">
                <p className="text-[11px] font-bold text-primary font-sans">Cuplikan Teks OCR Asli:</p>
                {ocrEngine && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-sans font-semibold">
                    {ocrEngine}
                  </span>
                )}
              </div>
              &ldquo;{ocrText.slice(0, 400)}{ocrText.length > 400 ? "…" : ""}&rdquo;
            </div>
          )}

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

            <div className="flex items-center gap-2">
              {aiError && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchAiSuggestions(ocrText)}
                  className="text-xs rounded-xl"
                  disabled={aiLoading}
                >
                  <RotateCcw className="w-3.5 h-3.5 mr-1" />
                  Coba Lagi
                </Button>
              )}
              <Button
                onClick={() => setCurrentStep(4)}
                disabled={aiLoading}
                className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold gap-1.5"
              >
                Periksa & Edit Metadata
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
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
              handleSaveDocument()
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs font-semibold">Judul / Nama Dokumen Arsip</Label>
                <Input
                  value={metadata.title}
                  onChange={(e) => setMetadata({ ...metadata, title: e.target.value })}
                  placeholder="Contoh: Surat Keterangan Domisili Usaha..."
                  className="rounded-xl text-xs sm:text-sm bg-background"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Nomor Surat</Label>
                <Input
                  value={metadata.documentNumber}
                  onChange={(e) => setMetadata({ ...metadata, documentNumber: e.target.value })}
                  placeholder="Contoh: 503/089/Kel.XXX/II/2025"
                  className="rounded-xl text-xs sm:text-sm bg-background font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Kategori Dokumen</Label>
                <Select
                  value={metadata.category}
                  onValueChange={(v) => setMetadata({ ...metadata, category: v })}
                >
                  <SelectTrigger className="rounded-xl text-xs sm:text-sm bg-background">
                    <SelectValue placeholder="Pilih kategori..." />
                  </SelectTrigger>
                  <SelectContent>
                    {ARCHIVE_CATEGORIES.map((cat) => (
                      <SelectItem key={cat.id} value={cat.name} className="text-xs">
                        [{cat.code}] {cat.name}
                      </SelectItem>
                    ))}
                    {metadata.category &&
                      !ARCHIVE_CATEGORIES.some((c) => c.name === metadata.category) && (
                        <SelectItem value={metadata.category} className="text-xs">
                          {metadata.category}
                        </SelectItem>
                      )}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Nama Pemohon</Label>
                <Input
                  value={metadata.applicantName}
                  onChange={(e) => setMetadata({ ...metadata, applicantName: e.target.value })}
                  placeholder="Nama lengkap pemohon"
                  className="rounded-xl text-xs sm:text-sm bg-background"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">NIK Pemohon</Label>
                <Input
                  value={metadata.applicantNik}
                  onChange={(e) => setMetadata({ ...metadata, applicantNik: e.target.value })}
                  placeholder="16 digit NIK"
                  className="rounded-xl text-xs sm:text-sm bg-background font-mono"
                  maxLength={16}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">RT / RW</Label>
                <Input
                  value={metadata.rtRw}
                  onChange={(e) => setMetadata({ ...metadata, rtRw: e.target.value })}
                  placeholder="Contoh: RT 04 / RW 08"
                  className="rounded-xl text-xs sm:text-sm bg-background"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Tanggal Surat & Tahun</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    value={metadata.date}
                    onChange={(e) => setMetadata({ ...metadata, date: e.target.value })}
                    placeholder="14 Februari 2025"
                    className="rounded-xl text-xs bg-background"
                  />
                  <Input
                    value={metadata.year}
                    onChange={(e) => setMetadata({ ...metadata, year: e.target.value })}
                    placeholder="2025"
                    className="rounded-xl text-xs bg-background"
                    maxLength={4}
                  />
                </div>
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs font-semibold">Keterangan / Keperluan Surat</Label>
                <Textarea
                  value={metadata.description}
                  onChange={(e) => setMetadata({ ...metadata, description: e.target.value })}
                  rows={2}
                  placeholder="Ringkasan keperluan dokumen..."
                  className="rounded-xl text-xs sm:text-sm bg-background resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Lokasi Simpan</Label>
                <Input
                  value={metadata.storageLocation}
                  onChange={(e) => setMetadata({ ...metadata, storageLocation: e.target.value })}
                  placeholder="Rak Digital / 2025 / SKU / 503-089"
                  className="rounded-xl text-xs sm:text-sm bg-background font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Tag</Label>
                <Input
                  value={metadata.tags}
                  onChange={(e) => setMetadata({ ...metadata, tags: e.target.value })}
                  placeholder="Tag dipisah koma"
                  className="rounded-xl text-xs sm:text-sm bg-background"
                />
              </div>
            </div>

            {saveError && (
              <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-3 text-xs text-destructive flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{saveError}</span>
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-border/70">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCurrentStep(3)}
                className="text-xs rounded-xl"
                disabled={saveLoading}
              >
                <ArrowLeft className="w-3.5 h-3.5 mr-1" />
                Kembali ke Saran AI
              </Button>

              <Button
                type="submit"
                disabled={saveLoading}
                className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold gap-1.5 shadow-md"
              >
                {saveLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Menyimpan & Membuat Embedding...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Arsipkan Dokumen
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* STEP 5: SUCCESS */}
      {currentStep === 5 && (
        <Card className="p-8 sm:p-10 rounded-3xl border border-emerald-500/30 bg-gradient-to-b from-card via-card to-emerald-500/5 shadow-xl text-center max-w-xl mx-auto space-y-5 animate-slide-in-up">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto shadow-sm ring-4 ring-emerald-500/20">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold text-foreground">Dokumen Berhasil Diarsipkan!</h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Dokumen telah resmi tersimpan di database dengan embedding semantik untuk pencarian AI.
            </p>
            {savedDocId && (
              <p className="text-[11px] font-mono text-muted-foreground">
                ID: {savedDocId}
              </p>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-muted/40 border border-border/70 text-left text-xs space-y-2">
            <div className="flex justify-between items-center pb-2 border-b border-border/60">
              <span className="font-semibold text-foreground">{metadata.title}</span>
              <Badge className="bg-emerald-600 text-white text-[10px]">v1.0 Terarsip</Badge>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
              <div>
                No: <strong className="text-foreground font-mono">{metadata.documentNumber}</strong>
              </div>
              <div>
                Pemohon: <strong className="text-foreground">{metadata.applicantName}</strong>
              </div>
              <div>
                Kategori: <span className="text-foreground">{metadata.category}</span>
              </div>
              <div>
                Lokasi: <span className="text-primary font-mono">{metadata.storageLocation}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              onClick={handleReset}
              variant="outline"
              className="rounded-xl text-xs font-semibold gap-1.5 w-full sm:w-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Upload Dokumen Baru
            </Button>
            <Link href="/search">
              <Button className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold gap-1.5 w-full sm:w-auto">
                <Sparkles className="w-3.5 h-3.5" />
                Cari via Semantic Search
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        </Card>
      )}
    </div>
  )
}

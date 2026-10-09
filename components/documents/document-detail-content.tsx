"use client"

import { useState } from "react"
import { ArchiveDocument, MOCK_DOCUMENTS } from "@/lib/mock-data"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Download,
  Printer,
  Share2,
  Edit3,
  CheckCircle2,
  Clock,
  FileText,
  History,
  ShieldCheck,
  User,
  Calendar,
  Hash,
  Folder,
  Sparkles,
  ArrowLeft,
  ExternalLink,
  Copy,
  Check,
  ZoomIn,
  ZoomOut,
  RotateCw,
} from "lucide-react"
import Link from "next/link"

interface DocumentDetailContentProps {
  document: ArchiveDocument
}

export function DocumentDetailContent({ document: doc }: DocumentDetailContentProps) {
  const [copied, setCopied] = useState(false)
  const [zoomLevel, setZoomLevel] = useState(100)
  const [downloadSuccess, setDownloadSuccess] = useState(false)

  const handleCopyNumber = () => {
    navigator.clipboard.writeText(doc.documentNumber)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleDownload = () => {
    setDownloadSuccess(true)
    setTimeout(() => setDownloadSuccess(false), 3000)
  }

  return (
    <div className="space-y-4">
      {/* Back button and quick actions header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
        <Button variant="ghost" size="sm" asChild className="text-xs text-muted-foreground hover:text-foreground w-fit rounded-xl">
          <Link href="/documents" className="flex items-center gap-1.5">
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Daftar Arsip
          </Link>
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyNumber}
            className="h-8 text-xs rounded-xl border-border bg-card hover:bg-secondary gap-1.5"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? "Tersalin!" : "Salin No. Surat"}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="h-8 text-xs rounded-xl border-border bg-card hover:bg-secondary gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak
          </Button>

          <Button
            onClick={handleDownload}
            size="sm"
            className="h-8 text-xs rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5 shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            {downloadSuccess ? "Mengunduh Berkas..." : "Unduh Dokumen Asli"}
          </Button>
        </div>
      </div>

      {/* Main 2-Column Layout: Document Preview on Left, Metadata & Version on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT: Document Preview (7 Cols) */}
        <div className="lg:col-span-7 space-y-3">
          <Card className="p-4 rounded-2xl border border-border/80 shadow-sm bg-card">
            {/* Viewer Toolbar */}
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-border/70 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-foreground">Pratinjau Berkas</span>
                <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/20">
                  {doc.fileType} • {doc.fileSize}
                </Badge>
              </div>

              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setZoomLevel((z) => Math.max(75, z - 15))}
                  className="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </Button>
                <span className="text-[11px] font-mono text-muted-foreground w-10 text-center">
                  {zoomLevel}%
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setZoomLevel((z) => Math.min(150, z + 15))}
                  className="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>

            {/* Document Digital Viewer Simulator */}
            <div className="bg-muted/40 rounded-xl p-3 sm:p-6 overflow-auto max-h-[680px] flex items-center justify-center border border-border/60">
              <div
                style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: "top center" }}
                className="bg-white text-slate-900 w-full max-w-[500px] min-h-[640px] p-6 sm:p-8 rounded-lg shadow-xl border border-slate-200 transition-transform duration-200 relative font-serif text-[11px] leading-relaxed select-text"
              >
                {/* Watermark */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-5 select-none rotate-[-30deg]">
                  <span className="text-6xl font-bold uppercase tracking-widest text-slate-900">
                    E-ARSIP RESMI
                  </span>
                </div>

                {/* Kop Surat Resmi */}
                <div className="text-center border-b-2 border-slate-900 pb-3 mb-4">
                  <h4 className="text-[11px] font-bold tracking-wider uppercase">
                    Pemerintah Kota Bandung
                  </h4>
                  <h3 className="text-[12px] font-extrabold uppercase">
                    Kecamatan Sukajadi
                  </h3>
                  <h2 className="text-[14px] font-black tracking-tight uppercase text-emerald-800">
                    Kelurahan Sukajadi
                  </h2>
                  <p className="text-[9px] font-sans text-slate-600 mt-0.5">
                    Jl. Sukajadi No. 120 Bandung 40162 • Telp: (022) 2038192 • email: kel.sukajadi@bandung.go.id
                  </p>
                </div>

                {/* Judul & Nomor Surat */}
                <div className="text-center my-3">
                  <h3 className="font-bold underline text-[12px] uppercase">
                    {doc.title}
                  </h3>
                  <p className="font-sans text-[10px] text-slate-700 font-mono mt-0.5">
                    Nomor: {doc.documentNumber}
                  </p>
                </div>

                {/* Isi Surat */}
                <div className="space-y-2.5 my-4 text-justify font-sans text-[11px]">
                  <p>
                    Yang bertanda tangan di bawah ini, Lurah Sukajadi Kecamatan Sukajadi Kota Bandung, dengan ini menerangkan bahwa:
                  </p>

                  <div className="pl-4 space-y-1 font-mono text-[10px] bg-slate-50 p-2.5 rounded border border-slate-200">
                    <div className="grid grid-cols-3">
                      <span className="text-slate-600">Nama Lengkap</span>
                      <span className="col-span-2 font-bold">: {doc.applicantName}</span>
                    </div>
                    <div className="grid grid-cols-3">
                      <span className="text-slate-600">NIK KTP</span>
                      <span className="col-span-2 font-bold">: {doc.applicantNik}</span>
                    </div>
                    <div className="grid grid-cols-3">
                      <span className="text-slate-600">Alamat / Wilayah</span>
                      <span className="col-span-2">: {doc.rtRw} Kelurahan Sukajadi</span>
                    </div>
                    <div className="grid grid-cols-3">
                      <span className="text-slate-600">Keperluan</span>
                      <span className="col-span-2">: {doc.description}</span>
                    </div>
                  </div>

                  <p>
                    Demikian surat keterangan ini kami terbitkan dengan sebenarnya agar dapat dipergunakan sebagaimana mestinya oleh pihak yang berkepentingan.
                  </p>
                </div>

                {/* Tanda Tangan & Stempel Digital */}
                <div className="mt-8 flex justify-end">
                  <div className="text-center w-48 font-sans">
                    <p className="text-[10px] text-slate-600">Bandung, {doc.date}</p>
                    <p className="font-bold text-[10px] mt-0.5">Lurah Sukajadi</p>

                    {/* Stempel & QR Validasi */}
                    <div className="my-2 flex items-center justify-center relative">
                      <div className="w-16 h-16 rounded-full border-2 border-emerald-600/70 flex flex-col items-center justify-center text-[7px] font-bold text-emerald-700 rotate-[-12deg] p-1 uppercase">
                        <span>Kelurahan</span>
                        <span className="font-extrabold text-[8px]">TERVERIFIKASI</span>
                        <span>Sukajadi</span>
                      </div>
                    </div>

                    <p className="font-bold underline text-[11px]">H. DEDI KURNIAWAN, S.AP</p>
                    <p className="text-[9px] text-slate-500 font-mono">NIP. 19780512 200212 1 002</p>
                  </div>
                </div>

                {/* Digital Hash Footer */}
                <div className="mt-6 pt-2 border-t border-dashed border-slate-300 text-[8px] font-mono text-slate-400 flex items-center justify-between">
                  <span>SHA-256: 7f8a3c...e89b20 (Digital Archive Verified)</span>
                  <span>Ver: {doc.version}</span>
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* RIGHT: Metadata & Version History (5 Cols) */}
        <div className="lg:col-span-5 space-y-4">
          <Tabs defaultValue="metadata" className="w-full">
            <TabsList className="w-full grid grid-cols-2 h-10 rounded-xl bg-muted/70 p-1">
              <TabsTrigger value="metadata" className="rounded-lg text-xs font-semibold gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                Metadata Berkas
              </TabsTrigger>
              <TabsTrigger value="versions" className="rounded-lg text-xs font-semibold gap-1.5">
                <History className="w-3.5 h-3.5" />
                Riwayat Versi ({doc.versionsList.length})
              </TabsTrigger>
            </TabsList>

            {/* TAB 1: METADATA */}
            <TabsContent value="metadata" className="space-y-4 mt-3">
              <Card className="p-4 rounded-2xl border border-border/80 shadow-sm space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-base font-bold text-foreground">{doc.title}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{doc.description}</p>
                  </div>
                  <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs shrink-0">
                    <CheckCircle2 className="w-3 h-3 mr-1" />
                    Terverifikasi
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 rounded-xl bg-muted/50 border border-border/60">
                    <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <Hash className="w-3 h-3 text-primary" /> Nomor Surat
                    </span>
                    <p className="font-mono font-bold text-foreground mt-1 text-[11px] break-all">
                      {doc.documentNumber}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-xl bg-muted/50 border border-border/60">
                    <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <Folder className="w-3 h-3 text-primary" /> Kategori
                    </span>
                    <p className="font-bold text-foreground mt-1 text-[11px] truncate">
                      {doc.category}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-xl bg-muted/50 border border-border/60">
                    <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-primary" /> Tanggal Terbit
                    </span>
                    <p className="font-bold text-foreground mt-1 text-[11px]">
                      {doc.date}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-xl bg-muted/50 border border-border/60">
                    <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-primary" /> Tahun Arsip
                    </span>
                    <p className="font-bold text-foreground mt-1 text-[11px]">
                      Tahun {doc.year}
                    </p>
                  </div>
                </div>

                {/* Subjek / Pemohon */}
                <div className="p-3 rounded-xl bg-muted/30 border border-border/60 text-xs space-y-1.5">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Data Pemohon / Warga
                  </p>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Nama:</span>
                    <span className="font-bold text-foreground">{doc.applicantName}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">NIK KTP:</span>
                    <span className="font-mono text-foreground">{doc.applicantNik}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Wilayah:</span>
                    <span className="text-foreground">{doc.rtRw}</span>
                  </div>
                </div>

                {/* Arsip Information */}
                <div className="p-3 rounded-xl bg-muted/30 border border-border/60 text-xs space-y-1.5">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Penyimpanan & Petugas
                  </p>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Diunggah Oleh:</span>
                    <span className="font-medium text-foreground">{doc.uploadedBy}</span>
                  </div>
                  {doc.verifiedBy && (
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Divalidasi Oleh:</span>
                      <span className="font-medium text-foreground">{doc.verifiedBy}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Lokasi Rak:</span>
                    <span className="font-mono text-primary font-medium">{doc.storageLocation}</span>
                  </div>
                </div>

                {/* OCR Confidence Box */}
                <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-foreground flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-primary" />
                      Hasil Ekstraksi OCR Cerdas
                    </span>
                    <span className="font-bold text-primary">{doc.ocrConfidence}% Match</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground italic line-clamp-3">
                    &ldquo;{doc.ocrSnippet}&rdquo;
                  </p>
                </div>

                {/* Tags */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {doc.tags.map((tag) => (
                    <Badge key={tag} variant="secondary" className="text-[11px] font-normal">
                      #{tag}
                    </Badge>
                  ))}
                </div>
              </Card>
            </TabsContent>

            {/* TAB 2: VERSION HISTORY */}
            <TabsContent value="versions" className="space-y-3 mt-3">
              <Card className="p-4 rounded-2xl border border-border/80 shadow-sm space-y-3">
                <div className="mb-2">
                  <h3 className="text-sm font-bold text-foreground">Riwayat Perubahan & Audit Trail</h3>
                  <p className="text-xs text-muted-foreground">Pelacakan versi berkas sejak unggah awal</p>
                </div>

                <div className="space-y-3 relative before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
                  {doc.versionsList.map((ver, index) => (
                    <div key={ver.version} className="relative pl-7 group">
                      <div
                        className={`absolute left-1.5 top-1.5 w-3.5 h-3.5 rounded-full border-2 border-background transition-transform group-hover:scale-125 ${
                          index === 0 ? "bg-primary ring-2 ring-primary/20" : "bg-muted-foreground"
                        }`}
                      />
                      <div className="p-3 rounded-xl bg-muted/40 border border-border/60 hover:bg-secondary/60 transition-colors text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-foreground flex items-center gap-1.5">
                            {ver.version}
                            {index === 0 && (
                              <Badge variant="outline" className="text-[9px] bg-primary/10 text-primary border-primary/20 h-4 px-1.5">
                                Aktif
                              </Badge>
                            )}
                          </span>
                          <span className="text-[10px] text-muted-foreground">{ver.date}</span>
                        </div>
                        <p className="text-xs text-foreground/90">{ver.changes}</p>
                        <div className="flex items-center justify-between pt-1 text-[10px] text-muted-foreground">
                          <span>Oleh: <strong className="text-foreground">{ver.author}</strong></span>
                          <span className="font-mono">{ver.fileSize}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  )
}

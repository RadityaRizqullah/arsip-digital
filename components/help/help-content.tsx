"use client"

import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Search, BookOpen, Sparkles, ShieldCheck, Mail, HelpCircle, FileText, UploadCloud } from "lucide-react"

const helpCategories = [
  {
    icon: BookOpen,
    title: "Panduan Pengarsipan",
    description: "Pedoman tata naskah dinas & klasifikasi surat",
    color: "bg-primary text-primary-foreground",
  },
  {
    icon: Sparkles,
    title: "Tips Pencarian AI",
    description: "Cara menggunakan kata kunci & semantik natural",
    color: "bg-emerald-600 text-white",
  },
  {
    icon: UploadCloud,
    title: "Standar Scan & OCR",
    description: "Ketentuan format PDF/JPG & resolusi dokumen",
    color: "bg-blue-600 text-white",
  },
  {
    icon: ShieldCheck,
    title: "Keamanan & Hak Akses",
    description: "Kerahasiaan data kependudukan dan NIK warga",
    color: "bg-amber-600 text-white",
  },
]

const faqs = [
  {
    question: "Bagaimana alur digitalisasi dokumen arsip?",
    answer: "Alur pengarsipan terdiri dari 5 tahap: Unggah Berkas → Pemindaian Teks OCR Otomatis → Saran Metadata AI → Review & Koreksi oleh Petugas → Berkas Tersimpan Resmi ke Katalog.",
  },
  {
    question: "Bagaimana cara kerja Pencarian Cerdas AI?",
    answer: "Anda dapat mengetik dengan bahasa sehari-hari seperti 'surat domisili tahun 2025' atau 'keterangan usaha pak budi'. Mesin AI akan mencocokkan makna kalimat dengan seluruh teks isi dokumen hasil scan OCR.",
  },
  {
    question: "Format dan batas ukuran berkas apa saja yang didukung?",
    answer: "Sistem mendukung format PDF, JPG, dan PNG dengan ukuran maksimal 25 MB per dokumen.",
  },
  {
    question: "Apakah riwayat perubahan berkas tersimpan?",
    answer: "Ya, setiap dokumen memiliki tab Riwayat Versi (Audit Trail) yang mencatat waktu unggah, author/petugas, nomor revisi, dan log perubahan metadata.",
  },
]

export function HelpContent() {
  return (
    <div className="space-y-6 animate-fade-in w-full">
      <div className="relative">
        <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Cari topik bantuan atau pertanyaan seputar E-Arsip..."
          className="pl-10 h-12 rounded-2xl bg-card border-border text-sm"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {helpCategories.map((category) => {
          const Icon = category.icon
          return (
            <Card
              key={category.title}
              className="p-5 rounded-2xl border border-border/80 shadow-sm hover:shadow-md transition-all duration-300 cursor-pointer group"
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-10 h-10 rounded-xl ${category.color} flex items-center justify-center shrink-0 transition-transform group-hover:scale-110`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-foreground group-hover:text-primary transition-colors">
                    {category.title}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">{category.description}</p>
                </div>
              </div>
            </Card>
          )
        })}
      </div>

      <Card className="p-6 rounded-2xl border border-border/80 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <HelpCircle className="w-5 h-5 text-primary" />
          <h3 className="font-bold text-base text-foreground">Pertanyaan yang Sering Diajukan (FAQ)</h3>
        </div>

        <div className="space-y-4">
          {faqs.map((faq, index) => (
            <div key={index} className="p-4 rounded-xl bg-muted/40 border border-border/60 space-y-1.5">
              <h4 className="font-semibold text-xs text-foreground">{faq.question}</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">{faq.answer}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

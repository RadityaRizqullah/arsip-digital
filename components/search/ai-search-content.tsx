"use client"

import { useState, useEffect } from "react"
import { useSearchParams } from "next/navigation"
import { MOCK_DOCUMENTS, ArchiveDocument } from "@/lib/mock-data"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Sparkles,
  Search,
  FileText,
  Eye,
  Download,
  CheckCircle2,
  SlidersHorizontal,
  Bot,
  ArrowRight,
  HelpCircle,
  Lightbulb,
  Zap,
} from "lucide-react"
import Link from "next/link"

const SUGGESTED_QUERIES = [
  "surat domisili tahun 2025",
  "surat keterangan usaha pak hendra rw 07",
  "pengantar nikah kelurahan sukajadi",
  "letter c tanah persil somawidjaja",
  "surat keterangan tidak mampu beasiswa kip",
  "keterangan kematian taspen 2025",
]

export function AiSearchContent() {
  const searchParams = useSearchParams()
  const initialQuery = searchParams.get("q") || ""

  const [query, setQuery] = useState(initialQuery)
  const [activeQuery, setActiveQuery] = useState(initialQuery || "surat domisili tahun 2025")
  const [isSearching, setIsSearching] = useState(false)
  const [filterYear, setFilterYear] = useState<string>("all")
  const [filterCategory, setFilterCategory] = useState<string>("all")

  // Simulate semantic AI matching
  const searchResults = MOCK_DOCUMENTS.map((doc) => {
    let score = 70
    const lowerQ = activeQuery.toLowerCase()
    const tokens = lowerQ.split(" ").filter((t) => t.length > 2)

    let matchedTokens = 0
    tokens.forEach((t) => {
      if (
        doc.title.toLowerCase().includes(t) ||
        doc.category.toLowerCase().includes(t) ||
        doc.description.toLowerCase().includes(t) ||
        doc.applicantName.toLowerCase().includes(t) ||
        doc.documentNumber.toLowerCase().includes(t) ||
        doc.rtRw.toLowerCase().includes(t) ||
        (doc.ocrSnippet && doc.ocrSnippet.toLowerCase().includes(t))
      ) {
        matchedTokens += 1
      }
    })

    if (tokens.length > 0) {
      score = Math.min(99, Math.max(65, Math.round((matchedTokens / tokens.length) * 40 + 60)))
    }

    // Boost exact matches
    if (lowerQ.includes("domisili") && doc.category.includes("Domisili")) score = Math.max(score, 96)
    if (lowerQ.includes("2025") && doc.year === 2025) score = Math.min(99, score + 5)
    if (lowerQ.includes("usaha") && doc.category.includes("Usaha")) score = Math.max(score, 98)
    if (lowerQ.includes("letter c") && doc.category.includes("Letter C")) score = Math.max(score, 97)
    if (lowerQ.includes("nikah") && doc.category.includes("Nikah")) score = Math.max(score, 95)
    if (lowerQ.includes("tidak mampu") && doc.category.includes("Tidak Mampu")) score = Math.max(score, 94)

    return {
      ...doc,
      aiMatchScore: score,
    }
  })
    .filter((doc) => {
      if (filterYear !== "all" && doc.year.toString() !== filterYear) return false
      if (filterCategory !== "all" && !doc.category.toLowerCase().includes(filterCategory.toLowerCase())) return false
      return true
    })
    .sort((a, b) => b.aiMatchScore - a.aiMatchScore)

  const handleSearch = (customQ?: string) => {
    const qToUse = customQ !== undefined ? customQ : query
    if (!qToUse.trim()) return

    setIsSearching(true)
    setActiveQuery(qToUse)
    if (customQ) setQuery(customQ)

    setTimeout(() => {
      setIsSearching(false)
    }, 300)
  }

  return (
    <div className="space-y-5">
      {/* AI Search Engine Banner */}
      <Card className="p-6 rounded-3xl border border-primary/20 bg-gradient-to-br from-card via-primary/5 to-card shadow-sm">
        <div className="max-w-3xl mx-auto text-center space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            Pencarian Bahasa Alami (Natural Language Semantic Search)
          </div>
          <h2 className="text-xl md:text-2xl font-bold text-foreground">
            Cari Arsip Seperti Berbicara dengan Petugas
          </h2>
          <p className="text-xs md:text-sm text-muted-foreground">
            Ketik pertanyaan atau kata kunci bebas. Sistem AI memahami makna konteks, isi dokumen scan OCR, nama warga, dan nomor surat.
          </p>

          {/* Search Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleSearch()
            }}
            className="relative mt-4 flex items-center shadow-lg rounded-2xl overflow-hidden border border-primary/30 bg-background focus-within:ring-2 focus-within:ring-primary/20"
          >
            <Search className="absolute left-4 w-5 h-5 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ketik query: misal 'surat domisili tahun 2025' atau 'usaha pak hendra rw 07'..."
              className="pl-12 pr-28 h-12 text-sm sm:text-base border-0 focus-visible:ring-0 rounded-2xl bg-transparent"
            />
            <Button
              type="submit"
              disabled={isSearching}
              className="absolute right-1.5 h-9 px-4 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-semibold text-xs gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isSearching ? "Mencari..." : "Cari AI"}
            </Button>
          </form>

          {/* Suggested Prompts */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-2">
            <span className="text-[11px] font-medium text-muted-foreground mr-1 flex items-center gap-1">
              <Lightbulb className="w-3 h-3 text-amber-500" />
              Contoh cepat:
            </span>
            {SUGGESTED_QUERIES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => handleSearch(item)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-muted/80 hover:bg-primary/10 hover:text-primary transition-colors text-muted-foreground border border-border/80"
              >
                &ldquo;{item}&rdquo;
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Results Header & Quick Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        <div>
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            Hasil Pencarian untuk &ldquo;<span className="text-primary">{activeQuery}</span>&rdquo;
          </h3>
          <p className="text-xs text-muted-foreground">
            Menampilkan {searchResults.length} dokumen yang paling relevan dengan skor semantik tertinggi
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
            className="h-8 text-xs rounded-xl border border-border bg-card px-2.5 text-foreground font-medium"
          >
            <option value="all">Semua Tahun</option>
            <option value="2025">Tahun 2025</option>
            <option value="2024">Tahun 2024</option>
          </select>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="h-8 text-xs rounded-xl border border-border bg-card px-2.5 text-foreground font-medium"
          >
            <option value="all">Semua Kategori</option>
            <option value="domisili">Domisili</option>
            <option value="usaha">Usaha</option>
            <option value="tidak mampu">SKTM</option>
            <option value="letter">Letter C</option>
          </select>
        </div>
      </div>

      {/* Results List */}
      <div className="space-y-3">
        {searchResults.map((doc, idx) => (
          <Card
            key={doc.id}
            className="p-4 sm:p-5 rounded-2xl border border-border/80 shadow-sm hover:shadow-md hover:border-primary/40 transition-all duration-300 group"
          >
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
              {/* Left detail */}
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-lg bg-primary/10 text-primary font-bold text-[11px]">
                    {doc.fileType}
                  </span>
                  <span className="text-[11px] font-mono text-muted-foreground bg-muted px-2 py-0.5 rounded">
                    {doc.documentNumber}
                  </span>
                  <Badge variant="outline" className="text-[10px] bg-secondary text-foreground font-normal">
                    {doc.category}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground">Tahun {doc.year}</span>
                </div>

                <div>
                  <Link
                    href={`/documents/${doc.id}`}
                    className="text-base font-bold text-foreground group-hover:text-primary transition-colors hover:underline"
                  >
                    {doc.title}
                  </Link>
                  <p className="text-xs text-muted-foreground mt-1">
                    {doc.description}
                  </p>
                </div>

                {/* OCR Snippet with highlighted context */}
                {doc.ocrSnippet && (
                  <div className="p-2.5 rounded-xl bg-muted/50 border border-border/70 text-xs font-mono text-foreground/80 space-y-1">
                    <div className="flex items-center gap-1.5 text-[10px] text-primary font-semibold font-sans">
                      <Zap className="w-3 h-3" />
                      Cuplikan Teks Terdeteksi OCR:
                    </div>
                    <p className="line-clamp-2 italic text-[11px] leading-relaxed">
                      &ldquo;{doc.ocrSnippet}&rdquo;
                    </p>
                  </div>
                )}

                {/* Metadata Pills */}
                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted-foreground">
                  <span>Pemohon: <strong className="text-foreground">{doc.applicantName}</strong> ({doc.rtRw})</span>
                  <span>•</span>
                  <span>Tanggal: <strong className="text-foreground">{doc.date}</strong></span>
                  <span>•</span>
                  <span>Lokasi: <span className="font-mono">{doc.storageLocation}</span></span>
                </div>
              </div>

              {/* Right score and action buttons */}
              <div className="flex md:flex-col items-center md:items-end justify-between md:justify-start gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-border/60">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-primary/10 text-primary">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span className="text-xs font-bold">{doc.aiMatchScore}% Relevan</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    asChild
                    size="sm"
                    className="h-8 px-3 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold"
                  >
                    <Link href={`/documents/${doc.id}`}>
                      <Eye className="w-3.5 h-3.5 mr-1" />
                      Lihat Berkas
                    </Link>
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 rounded-xl border-border hover:bg-secondary"
                    title="Unduh Berkas"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}

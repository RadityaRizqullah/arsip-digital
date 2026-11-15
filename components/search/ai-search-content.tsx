"use client"

import { useState, useEffect } from "react"
import { useSearchParams } from "next/navigation"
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
  Bot,
  ArrowRight,
  HelpCircle,
  Lightbulb,
  Zap,
  Loader2,
  AlertCircle,
  DatabaseZap,
} from "lucide-react"
import Link from "next/link"

interface SearchResult {
  id: string
  title: string
  documentNumber: string
  category: string
  year: number
  date: string
  fileType: string
  fileSize: string
  uploadedBy: string
  status: string
  applicantName: string
  applicantNik: string
  rtRw: string
  description: string
  tags: string[]
  ocrSnippet: string | null
  storageLocation: string
  ocrConfidence: number
  createdAt: string
  similarityScore: number
}

const SUGGESTED_QUERIES = [
  "surat domisili tahun 2025",
  "surat keterangan usaha pak hendra rw 07",
  "pengantar nikah kelurahan duren tiga",
  "letter c tanah persil somawidjaja",
  "surat keterangan tidak mampu beasiswa kip",
  "keterangan kematian taspen 2025",
]

export function AiSearchContent() {
  const searchParams = useSearchParams()
  const initialQuery = searchParams.get("q") || ""

  const [query, setQuery] = useState(initialQuery)
  const [activeQuery, setActiveQuery] = useState("")
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [results, setResults] = useState<SearchResult[]>([])
  const [hasSearched, setHasSearched] = useState(false)
  const [filterYear, setFilterYear] = useState<string>("all")
  const [filterCategory, setFilterCategory] = useState<string>("all")
  const [dbCategories, setDbCategories] = useState<{ id: string; name: string }[]>([])

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => { if (d.success) setDbCategories(d.categories) })
      .catch(() => {})
  }, [])

  const handleSearch = async (customQ?: string) => {
    const qToUse = customQ !== undefined ? customQ : query
    if (!qToUse.trim()) return

    setIsSearching(true)
    setSearchError(null)
    setActiveQuery(qToUse)
    setHasSearched(true)
    if (customQ !== undefined) setQuery(customQ)

    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: qToUse.trim(),
          category: filterCategory !== "all" ? filterCategory : undefined,
          year: filterYear !== "all" ? filterYear : undefined,
          limit: 20,
          threshold: 0.2,
        }),
      })

      const data = await res.json()

      if (!res.ok || !data.success) {
        throw new Error(data.error ?? "Pencarian gagal")
      }

      setResults(data.results ?? [])
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setSearchError(msg)
      setResults([])
    } finally {
      setIsSearching(false)
    }
  }

  useEffect(() => {
    if (initialQuery) {
      handleSearch(initialQuery)
    }
  }, [])

  const scoreColor = (score: number) => {
    if (score >= 80) return "text-emerald-600 bg-emerald-500/10"
    if (score >= 60) return "text-primary bg-primary/10"
    return "text-amber-600 bg-amber-500/10"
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
              disabled={isSearching || !query.trim()}
              className="absolute right-1.5 h-9 px-4 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-semibold text-xs gap-1.5"
            >
              {isSearching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {isSearching ? "Mencari..." : "Cari AI"}
            </Button>
          </form>

          {/* Suggested Queries */}
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {SUGGESTED_QUERIES.map((sq) => (
              <button
                key={sq}
                onClick={() => handleSearch(sq)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-muted/60 hover:bg-primary/10 hover:text-primary border border-border/60 hover:border-primary/30 text-[11px] text-muted-foreground font-medium transition-colors"
              >
                <Lightbulb className="w-3 h-3 shrink-0" />
                {sq}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* How It Works — shown before first search */}
      {!hasSearched && !isSearching && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            {
              icon: Bot,
              title: "Semantik Vektor AI",
              desc: "Embedding dari model nvidia/nemotron-3-embed-1b mengubah teks jadi vektor 2048 dimensi.",
            },
            {
              icon: DatabaseZap,
              title: "pgvector Similarity",
              desc: "Pencarian cosine similarity pada PostgreSQL + pgvector menemukan dokumen paling relevan.",
            },
            {
              icon: CheckCircle2,
              title: "Skor Relevansi Nyata",
              desc: "Setiap dokumen mendapat skor kemiripan semantik, bukan sekedar keyword matching.",
            },
          ].map(({ icon: Icon, title, desc }) => (
            <Card
              key={title}
              className="p-4 rounded-2xl border border-border/60 bg-card space-y-2"
            >
              <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <Icon className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-bold text-foreground">{title}</h4>
              <p className="text-[11px] leading-relaxed text-muted-foreground">{desc}</p>
            </Card>
          ))}
        </div>
      )}

      {/* Loading State */}
      {isSearching && (
        <Card className="p-10 rounded-2xl border border-border/60 shadow-sm text-center space-y-3">
          <Loader2 className="w-10 h-10 text-primary animate-spin mx-auto" />
          <p className="text-sm font-semibold text-foreground">
            Membuat embedding dan melakukan pencarian semantik...
          </p>
          <p className="text-xs text-muted-foreground">
            Mencocokkan vektor query &ldquo;{activeQuery}&rdquo; dengan {" "}
            dokumen di database
          </p>
        </Card>
      )}

      {/* Error State */}
      {searchError && !isSearching && (
        <Card className="p-5 rounded-2xl border border-destructive/20 bg-destructive/5 space-y-2">
          <div className="flex items-center gap-2 text-destructive font-semibold text-sm">
            <AlertCircle className="w-4 h-4" />
            Pencarian Gagal
          </div>
          <p className="text-xs text-destructive/80">{searchError}</p>
          <p className="text-xs text-muted-foreground">
            Pastikan database telah diinisialisasi dan OPENROUTER_API_KEY sudah diisi.{" "}
            <Link href="/api/db-init" className="underline text-primary">
              Inisialisasi DB
            </Link>
          </p>
        </Card>
      )}

      {/* Search Results */}
      {!isSearching && hasSearched && !searchError && (
        <>
          {/* Results header + filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                Hasil Pencarian untuk &ldquo;<span className="text-primary">{activeQuery}</span>&rdquo;
              </h3>
              <p className="text-xs text-muted-foreground">
                {results.length === 0
                  ? "Tidak ada dokumen yang relevan ditemukan"
                  : `Menampilkan ${results.length} dokumen dengan skor kemiripan semantik tertinggi`}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={filterYear}
                onChange={(e) => setFilterYear(e.target.value)}
                className="h-8 text-xs rounded-xl border border-border bg-card px-2.5 text-foreground font-medium"
              >
                <option value="all">Semua Tahun</option>
                {[2025, 2024, 2023, 2022].map((y) => (
                  <option key={y} value={String(y)}>
                    Tahun {y}
                  </option>
                ))}
              </select>

              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="h-8 text-xs rounded-xl border border-border bg-card px-2.5 text-foreground font-medium"
              >
                <option value="all">Semua Kategori</option>
                {dbCategories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Empty state */}
          {results.length === 0 && (
            <Card className="p-10 rounded-2xl border border-border/60 text-center space-y-3">
              <HelpCircle className="w-10 h-10 text-muted-foreground mx-auto" />
              <p className="text-sm font-semibold text-foreground">
                Belum ada dokumen yang cocok
              </p>
              <p className="text-xs text-muted-foreground">
                Coba kata kunci berbeda, atau upload dokumen terlebih dahulu agar dapat dicari.
              </p>
              <Link href="/upload">
                <Button className="rounded-xl text-xs font-bold gap-1.5 mt-2">
                  Upload Dokumen
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </Card>
          )}

          {/* Results list */}
          <div className="space-y-3">
            {results.map((doc, idx) => (
              <Card
                key={doc.id}
                className="p-4 sm:p-5 rounded-2xl border border-border/80 shadow-sm hover:shadow-md hover:border-primary/40 transition-all duration-300 group"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  {/* Left */}
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className="text-[10px] bg-muted/50 text-muted-foreground border-border/60 shrink-0"
                      >
                        <FileText className="w-3 h-3 mr-1" />
                        {doc.fileType ?? "PDF"}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="text-[10px] bg-primary/5 text-primary border-primary/20 shrink-0"
                      >
                        {doc.category}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/20 shrink-0"
                      >
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                        Terarsip
                      </Badge>
                      <span className="text-[10px] text-muted-foreground font-mono shrink-0">
                        #{String(idx + 1).padStart(2, "0")}
                      </span>
                    </div>

                    <div>
                      <Link
                        href={`/documents/${doc.id}`}
                        className="text-base font-bold text-foreground group-hover:text-primary transition-colors hover:underline"
                      >
                        {doc.title}
                      </Link>
                      <p className="text-xs text-muted-foreground mt-1">{doc.description}</p>
                    </div>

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

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted-foreground">
                      <span>
                        Pemohon: <strong className="text-foreground">{doc.applicantName}</strong>{" "}
                        ({doc.rtRw})
                      </span>
                      <span>·</span>
                      <span>
                        Tanggal: <strong className="text-foreground">{doc.date}</strong>
                      </span>
                      <span>·</span>
                      <span>
                        Lokasi: <span className="font-mono">{doc.storageLocation}</span>
                      </span>
                    </div>
                  </div>

                  {/* Right: score + actions */}
                  <div className="flex md:flex-col items-center md:items-end justify-between md:justify-start gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-border/60">
                    <div
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold ${scoreColor(doc.similarityScore)}`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {doc.similarityScore.toFixed(1)}% Relevan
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
        </>
      )}
    </div>
  )
}

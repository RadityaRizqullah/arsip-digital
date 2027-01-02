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
  const [semanticEnabled, setSemanticEnabled] = useState<boolean | null>(null)
  const [embeddingNotice, setEmbeddingNotice] = useState<{
    outdatedCount: number
    totalActiveDocs: number
    activeModel: string
    activeDim: number
  } | null>(null)
  const [activeModelInfo, setActiveModelInfo] = useState<{ model: string; dim: string } | null>(null)

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.settings) {
          setSemanticEnabled(d.settings.semantic_search_enabled !== "false")
          if (d.settings.embedding_effective_model) {
            setActiveModelInfo({
              model: d.settings.embedding_effective_model,
              dim: d.settings.embedding_effective_dimensions || "-",
            })
          }
        } else {
          setSemanticEnabled(true)
        }
      })
      .catch(() => {
        setSemanticEnabled(true)
      })
  }, [])

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => { if (d.success) setDbCategories(d.categories) })
      .catch(() => {})
  }, [])

  const handleSearch = async (customQ?: string) => {
    if (semanticEnabled === false) return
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
      if (typeof data.outdatedCount === "number" && data.outdatedCount > 0) {
        setEmbeddingNotice({
          outdatedCount: data.outdatedCount,
          totalActiveDocs: data.totalActiveDocs ?? 0,
          activeModel: data.activeModel ?? "",
          activeDim: data.activeDim ?? 0,
        })
      } else {
        setEmbeddingNotice(null)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setSearchError(msg)
      setResults([])
    } finally {
      setIsSearching(false)
    }
  }

  useEffect(() => {
    if (initialQuery && semanticEnabled === true) {
      handleSearch(initialQuery)
    }
  }, [initialQuery, semanticEnabled])

  const scoreColor = (score: number) => {
    if (score >= 80) return "text-emerald-600 bg-emerald-500/10"
    if (score >= 60) return "text-primary bg-primary/10"
    return "text-amber-600 bg-amber-500/10"
  }

  if (semanticEnabled === false) {
    return (
      <Card className="p-8 text-center max-w-2xl mx-auto space-y-4 border border-border bg-card shadow-2xs">
        <div className="w-12 h-12 rounded-full bg-amber-500/10 text-amber-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-base font-semibold text-foreground">
            Semantic Search Dinonaktifkan
          </h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Semantic Search sedang dinonaktifkan oleh admin. Hubungi administrator untuk mengaktifkannya kembali.
          </p>
        </div>
      </Card>
    )
  }

  return (
    <div className="space-y-5">
      {/* AI Search Engine Banner */}
      <Card className="p-5 sm:p-6 rounded-md border border-border bg-card shadow-2xs">
        <div className="max-w-2xl mx-auto text-center space-y-2.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-primary/10 text-primary text-xs font-medium font-mono">
            <Sparkles className="w-3.5 h-3.5" />
            Pencarian Bahasa Alami (Semantic Search)
          </div>
          <h2 className="text-base sm:text-lg font-bold text-foreground tracking-tight">
            Penelusuran Arsip Cerdas Berbasis Konteks
          </h2>
          <p className="text-xs text-muted-foreground leading-normal">
            Ketik kata kunci bebas atau pertanyaan. Sistem AI mencari makna semantik dari hasil scan OCR, nama pemohon, perihal surat, dan kode klasifikasi.
          </p>
          {activeModelInfo && (
            <p className="text-[11px] font-mono text-muted-foreground">
              Model aktif: {activeModelInfo.model} ({activeModelInfo.dim} dim)
            </p>
          )}

          {/* Search Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleSearch()
            }}
            className="relative mt-3 flex items-center rounded-md overflow-hidden border border-border bg-background focus-within:ring-1 focus-within:ring-primary shadow-xs"
          >
            <Search className="absolute left-3 w-4 h-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Contoh: surat domisili usaha rw 07, skck pak hendra..."
              className="pl-9 pr-24 h-10 text-xs sm:text-sm border-0 focus-visible:ring-0 rounded-md bg-transparent"
            />
            <Button
              type="submit"
              disabled={isSearching || !query.trim()}
              className="absolute right-1.5 h-7 px-3 rounded bg-primary text-primary-foreground hover:bg-primary/90 font-medium text-xs gap-1.5"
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
          <div className="flex flex-wrap justify-center gap-1.5 pt-2">
            {SUGGESTED_QUERIES.map((sq) => (
              <button
                key={sq}
                onClick={() => handleSearch(sq)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-secondary hover:bg-muted border border-border/60 text-[11px] text-muted-foreground hover:text-foreground font-medium transition-colors"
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
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              icon: Bot,
              title: "Semantik Vektor",
              desc: "Model embedding mengubah teks naskah dinas menjadi representasi vektor numerik berdimensi tinggi.",
            },
            {
              icon: DatabaseZap,
              title: "PostgreSQL pgvector",
              desc: "Pencarian kemiripan kosinus (cosine similarity) mengekstrak dokumen dengan relevansi kontekstual terbaik.",
            },
            {
              icon: CheckCircle2,
              title: "Skor Relevansi Terukur",
              desc: "Tiap dokumen terarsip diberi peringkat persentase kemiripan yang akurat dan dapat diverifikasi.",
            },
          ].map(({ icon: Icon, title, desc }) => (
            <Card
              key={title}
              className="p-3.5 rounded-md border border-border bg-card space-y-1.5 shadow-2xs"
            >
              <div className="w-7 h-7 rounded bg-secondary text-primary flex items-center justify-center border border-border/50">
                <Icon className="w-3.5 h-3.5" />
              </div>
              <h4 className="text-xs font-semibold text-foreground">{title}</h4>
              <p className="text-[11px] leading-relaxed text-muted-foreground">{desc}</p>
            </Card>
          ))}
        </div>
      )}

      {/* Loading State */}
      {isSearching && (
        <Card className="p-8 rounded-md border border-border text-center space-y-2 shadow-2xs">
          <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto" />
          <p className="text-xs font-semibold text-foreground">
            Menjalankan pencarian semantik vektor...
          </p>
          <p className="text-[11px] text-muted-foreground font-mono">
            Mencocokkan query &ldquo;{activeQuery}&rdquo; dengan pangkalan data arsip
          </p>
        </Card>
      )}

      {/* Error State */}
      {searchError && !isSearching && (
        <Card className="p-4 rounded-md border border-destructive/20 bg-destructive/5 space-y-2">
          <div className="flex items-center gap-2 text-destructive font-semibold text-xs">
            <AlertCircle className="w-4 h-4" />
            Pencarian Gagal
          </div>
          <p className="text-xs text-destructive/80">{searchError}</p>
          <p className="text-xs text-muted-foreground">
            Pastikan database, layanan embedding (lokal/API), dan pengaturan di{" "}
            <Link href="/settings?tab=system" className="underline text-primary">
              Pengaturan Sistem
            </Link>{" "}
            sudah dikonfigurasi dengan benar.
          </p>
        </Card>
      )}

      {/* Search Results */}
      {!isSearching && hasSearched && !searchError && (
        <>
          {embeddingNotice && embeddingNotice.outdatedCount > 0 && (
            <Card className="p-3.5 rounded-md border border-amber-500/30 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-300 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">
                    {embeddingNotice.outdatedCount} dari {embeddingNotice.totalActiveDocs} dokumen arsip belum di-embed ulang
                  </span>{" "}
                  untuk model aktif (<span className="font-mono">{embeddingNotice.activeModel}</span>,{" "}
                  {embeddingNotice.activeDim} dim) sehingga sementara tidak muncul di hasil pencarian ini.
                </div>
              </div>
              <Link href="/settings?tab=system" className="underline font-medium shrink-0">
                Pengaturan
              </Link>
            </Card>
          )}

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
                className="h-8 text-xs rounded-md border border-border bg-card px-2.5 text-foreground font-medium"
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
                className="h-8 text-xs rounded-md border border-border bg-card px-2.5 text-foreground font-medium"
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
            <Card className="p-8 rounded-md border border-border text-center space-y-2 shadow-2xs">
              <HelpCircle className="w-8 h-8 text-muted-foreground mx-auto opacity-30" />
              <p className="text-xs font-semibold text-foreground">
                Tidak ada dokumen yang cocok
              </p>
              <p className="text-xs text-muted-foreground">
                Coba gunakan kata kunci berbeda, atau unggah berkas baru ke sistem.
              </p>
              <Button asChild className="self-center rounded-md text-xs font-medium gap-1.5 mt-2 h-8">
                <Link href="/upload">
                  Unggah Dokumen
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </Button>
            </Card>
          )}

          {/* Results list */}
          <div className="space-y-3">
            {results.map((doc, idx) => (
              <Card
                key={doc.id}
                className="p-4 rounded-md border border-border bg-card shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-colors group"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  {/* Left */}
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 font-mono">
                      <Badge
                        variant="outline"
                        className="text-[10px] bg-secondary text-muted-foreground border-border shrink-0 rounded"
                      >
                        <FileText className="w-2.5 h-2.5 mr-1" />
                        {doc.fileType ?? "PDF"}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="text-[10px] bg-primary/10 text-primary border-primary/20 shrink-0 rounded font-sans font-medium"
                      >
                        {doc.category}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 shrink-0 rounded font-sans font-medium"
                      >
                        <CheckCircle2 className="w-2.5 h-2.5 mr-1" />
                        Terarsip
                      </Badge>
                      <span className="text-[10px] text-muted-foreground shrink-0 tabular-nums">
                        #{String(idx + 1).padStart(2, "0")}
                      </span>
                    </div>

                    <div>
                      <Link
                        href={`/documents/${doc.id}`}
                        className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors"
                      >
                        {doc.title}
                      </Link>
                      <p className="text-xs text-muted-foreground mt-0.5">{doc.description}</p>
                    </div>

                    {doc.ocrSnippet && (
                      <div className="p-2.5 rounded-md bg-muted/40 border border-border text-xs font-mono text-foreground/80 space-y-1">
                        <div className="flex items-center gap-1.5 text-[10px] text-primary font-medium font-sans">
                          <Zap className="w-3 h-3" />
                          Cuplikan Teks OCR:
                        </div>
                        <p className="line-clamp-2 italic text-[11px] leading-relaxed">
                          &ldquo;{doc.ocrSnippet}&rdquo;
                        </p>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
                      <span>
                        Pemohon: <strong className="text-foreground font-medium">{doc.applicantName}</strong>{" "}
                        ({doc.rtRw})
                      </span>
                      <span>·</span>
                      <span>
                        Tanggal: <strong className="text-foreground font-medium font-mono tabular-nums">{doc.date}</strong>
                      </span>
                      <span>·</span>
                      <span>
                        Lokasi: <span className="font-mono text-[11px]">{doc.storageLocation}</span>
                      </span>
                    </div>
                  </div>

                  {/* Right: score + actions */}
                  <div className="flex md:flex-col items-center md:items-end justify-between md:justify-start gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-border/60">
                    <div
                      className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-semibold ${scoreColor(doc.similarityScore)}`}
                    >
                      <Sparkles className="w-3 h-3" />
                      {doc.similarityScore.toFixed(1)}% Relevan
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        asChild
                        size="sm"
                        className="h-7 px-2.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-medium"
                      >
                        <Link href={`/documents/${doc.id}`}>
                          <Eye className="w-3 h-3 mr-1" />
                          Lihat Berkas
                        </Link>
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7 rounded-md border-border hover:bg-secondary"
                        title="Unduh Berkas"
                      >
                        <Download className="w-3 h-3" />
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

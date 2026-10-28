"use client"

import { useEffect, useMemo, useState } from "react"
import { ArchiveDocument, ARCHIVE_CATEGORIES } from "@/lib/document-types"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Search, Eye, Download, FileText, Calendar, User, CheckCircle2, Clock, RotateCcw, Loader2 } from "lucide-react"
import Link from "next/link"

const statusLabel = { archived: "Terarsip", processing: "Diproses", needs_review: "Perlu Review" }

export function DocumentsContent() {
  const [documents, setDocuments] = useState<ArchiveDocument[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("all")
  const [year, setYear] = useState("all")
  const [status, setStatus] = useState("all")

  const loadDocuments = async () => {
    setLoading(true)
    setError("")
    try {
      const params = new URLSearchParams()
      if (search) params.set("search", search)
      if (category !== "all") params.set("category", category)
      if (year !== "all") params.set("year", year)
      if (status !== "all") params.set("status", status)
      const res = await fetch(`/api/documents?${params.toString()}`)
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error ?? "Gagal memuat dokumen")
      setDocuments(data.documents)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat dokumen")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadDocuments() }, [category, year, status])
  useEffect(() => {
    const timeout = setTimeout(() => { void loadDocuments() }, 350)
    return () => clearTimeout(timeout)
  }, [search])

  const years = useMemo(() => [...new Set(documents.map((doc) => String(doc.year)))].sort().reverse(), [documents])
  const reset = () => { setSearch(""); setCategory("all"); setYear("all"); setStatus("all") }

  return (
    <div className="space-y-4">
      <Card className="p-4 rounded-2xl border-border/80 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1"><Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" /><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari judul, nomor, pemohon, atau NIK..." className="pl-9 rounded-xl" /></div>
          <Select value={category} onValueChange={setCategory}><SelectTrigger className="w-full lg:w-52 rounded-xl"><SelectValue placeholder="Kategori" /></SelectTrigger><SelectContent><SelectItem value="all">Semua kategori</SelectItem>{ARCHIVE_CATEGORIES.map((item) => <SelectItem key={item.id} value={item.name}>{item.name}</SelectItem>)}</SelectContent></Select>
          <Select value={year} onValueChange={setYear}><SelectTrigger className="w-full lg:w-32 rounded-xl"><SelectValue placeholder="Tahun" /></SelectTrigger><SelectContent><SelectItem value="all">Semua tahun</SelectItem>{years.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent></Select>
          <Button variant="outline" onClick={reset} className="rounded-xl"><RotateCcw className="w-4 h-4 mr-2" />Reset</Button>
        </div>
        <Tabs value={status} onValueChange={setStatus}><TabsList className="h-9"><TabsTrigger value="all">Semua</TabsTrigger><TabsTrigger value="archived">Terarsip</TabsTrigger><TabsTrigger value="processing">Diproses</TabsTrigger><TabsTrigger value="needs_review">Perlu Review</TabsTrigger></TabsList></Tabs>
      </Card>

      {error && <Card className="p-4 border-destructive text-destructive">{error}</Card>}
      {loading ? <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin" /></div> : documents.length === 0 ? <Card className="p-12 text-center rounded-2xl"><FileText className="w-10 h-10 mx-auto text-muted-foreground mb-3" /><p className="font-semibold">Belum ada dokumen</p><p className="text-sm text-muted-foreground">Dokumen yang tersimpan akan muncul di sini.</p></Card> : <div className="space-y-3">
        <p className="text-sm text-muted-foreground">Menampilkan {documents.length} dokumen</p>
        {documents.map((doc) => <Card key={doc.id} className="p-4 rounded-2xl border-border/80 hover:border-primary/30 transition-colors">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex shrink-0 items-center justify-center"><FileText className="w-5 h-5" /></div>
            <div className="flex-1 min-w-0"><div className="flex flex-wrap gap-2 items-center"><Link href={`/documents/${doc.id}`} className="font-semibold hover:text-primary truncate">{doc.title}</Link><Badge variant="outline">{doc.fileType}</Badge><Badge className={doc.status === "archived" ? "bg-emerald-600" : "bg-amber-600"}>{statusLabel[doc.status]}</Badge></div><p className="text-sm text-muted-foreground mt-1">{doc.documentNumber || "Tanpa nomor"} · {doc.category} · {doc.year}</p><div className="flex flex-wrap gap-3 text-xs text-muted-foreground mt-2"><span className="flex gap-1 items-center"><User className="w-3 h-3" />{doc.applicantName}</span><span className="flex gap-1 items-center"><Calendar className="w-3 h-3" />{doc.date || new Date(doc.createdAt).toLocaleDateString("id-ID")}</span><span>{doc.fileSize}</span></div></div>
            <div className="flex gap-2"><Button size="sm" variant="outline" asChild className="rounded-xl"><Link href={`/documents/${doc.id}`}><Eye className="w-4 h-4 mr-1" />Detail</Link></Button>{doc.fileUrl && <Button size="sm" variant="outline" asChild className="rounded-xl"><a href={doc.fileUrl} download><Download className="w-4 h-4" /></a></Button>}</div>
          </div>
        </Card>)}
      </div>}
    </div>
  )
}

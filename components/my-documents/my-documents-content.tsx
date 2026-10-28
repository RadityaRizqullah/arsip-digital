"use client"

import { useEffect, useState } from "react"
import { ArchiveDocument } from "@/lib/document-types"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { FileText, Clock, CheckCircle2, AlertCircle, Eye, Download, Search, UploadCloud, Trash2, Loader2 } from "lucide-react"
import Link from "next/link"

const labels = { archived: "Terarsip", processing: "Diproses", needs_review: "Perlu Review" }

export function MyDocumentsContent() {
  const [documents, setDocuments] = useState<ArchiveDocument[]>([])
  const [tab, setTab] = useState("all")
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [deleting, setDeleting] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (tab !== "all") params.set("status", tab)
      if (search) params.set("search", search)
      const res = await fetch(`/api/documents?${params}`)
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error ?? "Gagal memuat dokumen")
      setDocuments(data.documents)
      setError("")
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal memuat dokumen") }
    finally { setLoading(false) }
  }

  useEffect(() => { void load() }, [tab])
  useEffect(() => { const timeout = setTimeout(() => void load(), 350); return () => clearTimeout(timeout) }, [search])

  const deleteDocument = async (id: string) => {
    if (!window.confirm("Hapus dokumen ini beserta file fisiknya? Tindakan ini tidak dapat dibatalkan.")) return
    setDeleting(id)
    try {
      const res = await fetch(`/api/documents/${id}`, { method: "DELETE" })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error ?? "Gagal menghapus dokumen")
      setDocuments((current) => current.filter((doc) => doc.id !== id))
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal menghapus dokumen") }
    finally { setDeleting(null) }
  }

  return <div className="space-y-4">
    <Card className="p-4 rounded-2xl border-border/80 space-y-3"><div className="relative"><Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" /><Input className="pl-9 rounded-xl" placeholder="Cari dokumen saya..." value={search} onChange={(e) => setSearch(e.target.value)} /></div><Tabs value={tab} onValueChange={setTab}><TabsList><TabsTrigger value="all">Semua</TabsTrigger><TabsTrigger value="archived">Terarsip</TabsTrigger><TabsTrigger value="processing">Diproses</TabsTrigger><TabsTrigger value="needs_review">Perlu Review</TabsTrigger></TabsList></Tabs></Card>
    {error && <Card className="p-4 border-destructive text-destructive">{error}</Card>}
    {loading ? <div className="flex justify-center py-12"><Loader2 className="animate-spin" /></div> : documents.length === 0 ? <Card className="p-12 text-center rounded-2xl"><UploadCloud className="w-10 h-10 mx-auto mb-3 text-muted-foreground" /><p className="font-semibold">Belum ada dokumen</p><Link href="/upload" className="text-sm text-primary">Unggah dokumen pertama Anda</Link></Card> : documents.map((doc) => <Card key={doc.id} className="p-4 rounded-2xl"><div className="flex gap-3 items-start"><div className="w-10 h-10 flex shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><FileText className="w-5 h-5" /></div><div className="flex-1 min-w-0"><div className="flex flex-wrap items-center gap-2"><Link className="font-semibold hover:text-primary truncate" href={`/documents/${doc.id}`}>{doc.title}</Link><Badge className={doc.status === "archived" ? "bg-emerald-600" : "bg-amber-600"}>{labels[doc.status]}</Badge></div><p className="text-sm text-muted-foreground mt-1">{doc.documentNumber || "Tanpa nomor"} · {doc.category} · {doc.fileType} · {doc.fileSize}</p><p className="text-xs text-muted-foreground mt-1">Diunggah {new Date(doc.createdAt).toLocaleDateString("id-ID")}</p></div><div className="flex gap-1"><Button size="icon" variant="ghost" asChild><Link href={`/documents/${doc.id}`}><Eye className="w-4 h-4" /></Link></Button>{doc.fileUrl && <Button size="icon" variant="ghost" asChild><a href={doc.fileUrl} download><Download className="w-4 h-4" /></a></Button>}<Button size="icon" variant="ghost" className="text-destructive" disabled={deleting === doc.id} onClick={() => void deleteDocument(doc.id)}>{deleting === doc.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}</Button></div></div></Card>)}
  </div>
}

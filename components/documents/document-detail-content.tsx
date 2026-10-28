"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ArchiveDocument } from "@/lib/document-types"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Download, Printer, FileText, User, Calendar, Hash, Folder, ArrowLeft, Copy, Check, Trash2, Loader2 } from "lucide-react"
import Link from "next/link"

interface DocumentDetailContentProps { document: ArchiveDocument }

export function DocumentDetailContent({ document: doc }: DocumentDetailContentProps) {
  const [copied, setCopied] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")
  const router = useRouter()
  const fileUrl = doc.fileUrl || (doc.storagePath ? `/api/files/${encodeURIComponent(doc.storagePath)}` : null)

  const copyNumber = async () => { await navigator.clipboard.writeText(doc.documentNumber); setCopied(true); setTimeout(() => setCopied(false), 2000) }
  const remove = async () => {
    if (!window.confirm("Hapus dokumen ini beserta file fisiknya? Tindakan ini tidak dapat dibatalkan.")) return
    setDeleting(true); setError("")
    try { const res = await fetch(`/api/documents/${doc.id}`, { method: "DELETE" }); const data = await res.json(); if (!res.ok || !data.success) throw new Error(data.error ?? "Gagal menghapus dokumen"); router.push("/documents"); router.refresh() }
    catch (err) { setError(err instanceof Error ? err.message : "Gagal menghapus dokumen"); setDeleting(false) }
  }

  return <div className="space-y-4">
    <div className="flex flex-col sm:flex-row justify-between gap-3"><Button variant="ghost" size="sm" asChild><Link href="/documents"><ArrowLeft className="w-4 h-4 mr-2" />Kembali ke Daftar Arsip</Link></Button><div className="flex gap-2"><Button variant="outline" size="sm" onClick={copyNumber}>{copied ? <Check className="w-4 h-4 mr-1" /> : <Copy className="w-4 h-4 mr-1" />}{copied ? "Disalin" : "Salin Nomor"}</Button>{fileUrl && <Button variant="outline" size="sm" asChild><a href={fileUrl} download><Download className="w-4 h-4 mr-1" />Unduh</a></Button>}<Button variant="destructive" size="sm" disabled={deleting} onClick={() => void remove}>{deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4 mr-1" />}Hapus</Button></div></div>
    {error && <Card className="p-4 border-destructive text-destructive">{error}</Card>}
    <div className="grid lg:grid-cols-3 gap-4"><Card className="lg:col-span-2 overflow-hidden rounded-2xl"><div className="p-4 border-b font-semibold flex items-center gap-2"><FileText className="w-5 h-5 text-primary" />Preview Dokumen</div><div className="bg-muted/30 min-h-[500px] flex items-center justify-center">{fileUrl ? doc.fileType === "PDF" ? <iframe title={`Preview ${doc.title}`} src={fileUrl} className="w-full h-[600px] border-0" /> : <img src={fileUrl} alt={doc.title} className="max-w-full max-h-[600px] object-contain" /> : <div className="text-center text-muted-foreground"><FileText className="w-10 h-10 mx-auto mb-3" />File belum tersedia</div>}</div></Card>
      <Card className="p-5 rounded-2xl space-y-4"><div><p className="text-xs text-muted-foreground">Status</p><Badge className="mt-1 bg-emerald-600">{doc.status === "archived" ? "Terarsip" : doc.status}</Badge></div><div><p className="text-xs text-muted-foreground">Kategori</p><p className="font-medium flex gap-2 mt-1"><Folder className="w-4 h-4" />{doc.category}</p></div><div><p className="text-xs text-muted-foreground">Ukuran & Format</p><p className="font-medium mt-1">{doc.fileType} · {doc.fileSize || "-"}</p></div><div><p className="text-xs text-muted-foreground">Diunggah</p><p className="font-medium mt-1">{new Date(doc.createdAt).toLocaleString("id-ID")}</p></div><div><p className="text-xs text-muted-foreground">Lokasi Penyimpanan</p><p className="font-medium mt-1">{doc.storageLocation || "Penyimpanan lokal sementara"}</p></div></Card>
    </div>
    <Tabs defaultValue="metadata"><TabsList><TabsTrigger value="metadata">Metadata</TabsTrigger><TabsTrigger value="ocr">Hasil OCR</TabsTrigger><TabsTrigger value="description">Keterangan</TabsTrigger></TabsList><TabsContent value="metadata"><Card className="p-5 mt-3 rounded-2xl grid sm:grid-cols-2 gap-5"><Info label="Judul Dokumen" value={doc.title} /><Info label="Nomor Dokumen" value={doc.documentNumber || "-"} /><Info label="Nama Pemohon" value={doc.applicantName} /><Info label="NIK Pemohon" value={doc.applicantNik || "-"} /><Info label="RT/RW" value={doc.rtRw || "-"} /><Info label="Tanggal Dokumen" value={doc.date || "-"} /><Info label="Tahun" value={String(doc.year)} /><Info label="Tag" value={doc.tags?.join(", ") || "-"} /></Card></TabsContent><TabsContent value="ocr"><Card className="p-5 mt-3 rounded-2xl whitespace-pre-wrap text-sm">{doc.ocrFullText || doc.ocrSnippet || "Belum ada hasil OCR."}</Card></TabsContent><TabsContent value="description"><Card className="p-5 mt-3 rounded-2xl whitespace-pre-wrap text-sm">{doc.description || "Tidak ada keterangan tambahan."}</Card></TabsContent></Tabs>
  </div>
}
function Info({ label, value }: { label: string; value: string }) { return <div><p className="text-xs text-muted-foreground">{label}</p><p className="font-medium mt-1 break-words">{value}</p></div> }

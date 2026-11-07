"use client"

import { useState, useEffect } from "react"
import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { AdminHeader } from "@/components/admin/admin-header"
import {
  History,
  GitBranch,
  CheckCircle2,
  FileText,
  Clock,
  User,
  Search,
  Layers,
  Loader2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"

interface DocVersionItem {
  id: string
  title: string
  documentNumber: string
  category: string
  version: string
  uploadedBy: string
  updatedAt: string
  createdAt: string
  status: string
}

export default function AdminVersionsPage() {
  const [documents, setDocuments] = useState<DocVersionItem[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")

  useEffect(() => {
    fetch("/api/documents?limit=200")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setDocuments(d.documents)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const filtered = documents.filter((doc) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase()
    return (
      doc.title.toLowerCase().includes(q) ||
      doc.documentNumber.toLowerCase().includes(q) ||
      doc.category.toLowerCase().includes(q) ||
      doc.version.toLowerCase().includes(q)
    )
  })

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <AdminSidebar />
      </div>
      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <AdminHeader
          title="Riwayat Versi Dokumen"
          description="Pantau versi terkini seluruh dokumen yang tersimpan dalam sistem arsip."
          badgeText="Versi"
        />

        <div className="mt-5 space-y-4">
          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Card className="p-4 border border-border/80 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <Layers className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <p className="text-xl font-bold text-foreground">{documents.length}</p>
                  <p className="text-[11px] text-muted-foreground">Total Dokumen</p>
                </div>
              </div>
            </Card>
            <Card className="p-4 border border-border/80 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                </div>
                <div>
                  <p className="text-xl font-bold text-foreground">
                    {documents.filter((d) => d.status === "archived").length}
                  </p>
                  <p className="text-[11px] text-muted-foreground">Dokumen Terarsip</p>
                </div>
              </div>
            </Card>
            <Card className="p-4 border border-border/80 shadow-xs col-span-2 sm:col-span-1">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0">
                  <GitBranch className="w-4 h-4 text-blue-500" />
                </div>
                <div>
                  <p className="text-xl font-bold text-foreground">
                    {new Set(documents.map((d) => d.version)).size}
                  </p>
                  <p className="text-[11px] text-muted-foreground">Variasi Versi</p>
                </div>
              </div>
            </Card>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Cari judul, nomor, kategori, atau versi dokumen..."
              className="pl-9 h-9 text-sm rounded-xl"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Table */}
          <Card className="border border-border/80 shadow-xs">
            <CardHeader className="px-4 py-3 border-b border-border/60">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <History className="w-4 h-4 text-muted-foreground" />
                Daftar Versi Dokumen
              </CardTitle>
              <CardDescription className="text-xs">
                {loading ? "Memuat..." : `${filtered.length} dokumen ditemukan`}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : filtered.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground">
                  <GitBranch className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm font-medium">Belum ada dokumen</p>
                  <p className="text-xs mt-1">Upload dokumen untuk mulai melacak versi.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/60 bg-muted/30">
                        <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider py-2.5 px-4">Dokumen</th>
                        <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider py-2.5 px-3 hidden sm:table-cell">Kategori</th>
                        <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider py-2.5 px-3">Versi</th>
                        <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider py-2.5 px-3 hidden md:table-cell">Pengunggah</th>
                        <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider py-2.5 px-3 hidden lg:table-cell">Terakhir Diperbarui</th>
                        <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((doc) => (
                        <tr key={doc.id} className="border-b border-border/40 hover:bg-muted/20 transition-colors last:border-0">
                          <td className="py-3 px-4 max-w-[240px]">
                            <p className="text-xs font-medium text-foreground line-clamp-1">{doc.title}</p>
                            <p className="text-[11px] text-muted-foreground font-mono truncate mt-0.5">{doc.documentNumber || "-"}</p>
                          </td>
                          <td className="py-3 px-3 hidden sm:table-cell">
                            <span className="text-xs text-muted-foreground">{doc.category}</span>
                          </td>
                          <td className="py-3 px-3">
                            <Badge variant="secondary" className="text-[10px] font-mono">
                              {doc.version}
                            </Badge>
                          </td>
                          <td className="py-3 px-3 hidden md:table-cell">
                            <div className="flex items-center gap-1.5">
                              <User className="w-3 h-3 text-muted-foreground" />
                              <span className="text-xs text-muted-foreground truncate max-w-[120px]">{doc.uploadedBy}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3 hidden lg:table-cell">
                            <div className="flex items-center gap-1.5">
                              <Clock className="w-3 h-3 text-muted-foreground" />
                              <span className="text-xs text-muted-foreground">
                                {new Date(doc.updatedAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <Badge
                              variant={doc.status === "archived" ? "default" : doc.status === "processing" ? "secondary" : "destructive"}
                              className="text-[10px]"
                            >
                              {doc.status === "archived" ? "Terarsip" : doc.status === "processing" ? "Diproses" : "Perlu Review"}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}

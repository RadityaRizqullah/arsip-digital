"use client"

import { useState } from "react"
import { MOCK_DOCUMENTS, ArchiveDocument } from "@/lib/mock-data"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import {
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  Eye,
  Download,
  Search,
  UploadCloud,
  Edit3,
  Trash2,
  Sparkles,
} from "lucide-react"
import Link from "next/link"

export function MyDocumentsContent() {
  const [activeTab, setActiveTab] = useState<string>("all")
  const [searchQuery, setSearchQuery] = useState("")

  // Filter docs uploaded by current user (or simulated set)
  const myDocs = MOCK_DOCUMENTS.filter((doc) => {
    const matchesSearch =
      !searchQuery ||
      doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.documentNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.applicantName.toLowerCase().includes(searchQuery.toLowerCase())

    const matchesStatus = activeTab === "all" || doc.status === activeTab
    return matchesSearch && matchesStatus
  })

  const getStatusBadge = (status: ArchiveDocument["status"]) => {
    switch (status) {
      case "archived":
        return (
          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs font-semibold gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Terarsip
          </Badge>
        )
      case "needs_review":
        return (
          <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/20 text-xs font-semibold gap-1">
            <AlertCircle className="w-3.5 h-3.5" />
            Needs Review
          </Badge>
        )
      case "processing":
        return (
          <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20 text-xs font-semibold gap-1 animate-pulse">
            <Clock className="w-3.5 h-3.5" />
            Processing OCR
          </Badge>
        )
    }
  }

  const countArchived = MOCK_DOCUMENTS.filter((d) => d.status === "archived").length
  const countReview = MOCK_DOCUMENTS.filter((d) => d.status === "needs_review").length
  const countProcessing = MOCK_DOCUMENTS.filter((d) => d.status === "processing").length

  return (
    <div className="space-y-4">
      {/* Stats row for user uploads */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <Card className="p-3.5 rounded-2xl border border-border/80 bg-card">
          <span className="text-[11px] font-semibold text-muted-foreground">Total Unggahan Saya</span>
          <p className="text-xl font-bold text-foreground mt-0.5">{MOCK_DOCUMENTS.length} Berkas</p>
        </Card>
        <Card className="p-3.5 rounded-2xl border border-emerald-500/20 bg-emerald-500/5">
          <span className="text-[11px] font-semibold text-emerald-600">Selesai Terarsip</span>
          <p className="text-xl font-bold text-emerald-700 mt-0.5">{countArchived} Berkas</p>
        </Card>
        <Card className="p-3.5 rounded-2xl border border-amber-500/20 bg-amber-500/5">
          <span className="text-[11px] font-semibold text-amber-600">Needs Review</span>
          <p className="text-xl font-bold text-amber-700 mt-0.5">{countReview} Berkas</p>
        </Card>
        <Card className="p-3.5 rounded-2xl border border-blue-500/20 bg-blue-500/5">
          <span className="text-[11px] font-semibold text-blue-600">Processing OCR</span>
          <p className="text-xl font-bold text-blue-700 mt-0.5">{countProcessing} Berkas</p>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="p-4 rounded-2xl border border-border/80 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-auto">
            <TabsList className="h-10 p-1 rounded-xl bg-muted/70">
              <TabsTrigger value="all" className="text-xs px-3 rounded-lg">
                Semua ({MOCK_DOCUMENTS.length})
              </TabsTrigger>
              <TabsTrigger value="archived" className="text-xs px-3 rounded-lg">
                Terarsip ({countArchived})
              </TabsTrigger>
              <TabsTrigger value="needs_review" className="text-xs px-3 rounded-lg">
                Needs Review ({countReview})
              </TabsTrigger>
              <TabsTrigger value="processing" className="text-xs px-3 rounded-lg">
                Processing ({countProcessing})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari unggahan saya..."
              className="pl-9 pr-3 h-9 text-xs rounded-xl bg-background"
            />
          </div>
        </div>
      </Card>

      {/* Documents List */}
      <div className="space-y-3">
        {myDocs.length === 0 ? (
          <Card className="p-10 text-center rounded-2xl border border-dashed border-border">
            <p className="text-sm font-semibold text-foreground">Tidak ada dokumen dengan status ini</p>
            <p className="text-xs text-muted-foreground mt-1">Coba ganti filter tab atau kata kunci.</p>
          </Card>
        ) : (
          myDocs.map((doc) => (
            <Card
              key={doc.id}
              className="p-4 rounded-2xl border border-border/80 shadow-sm hover:shadow-md transition-all duration-300 group"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-start gap-3 flex-1">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0 group-hover:scale-105 transition-transform mt-0.5">
                    {doc.fileType}
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/documents/${doc.id}`}
                        className="font-bold text-sm text-foreground hover:text-primary transition-colors"
                      >
                        {doc.title}
                      </Link>
                      {getStatusBadge(doc.status)}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span className="font-mono">{doc.documentNumber}</span>
                      <span>•</span>
                      <span>Kategori: <strong className="text-foreground">{doc.category}</strong></span>
                      <span>•</span>
                      <span>Pemohon: {doc.applicantName}</span>
                      <span>•</span>
                      <span>Ukuran: {doc.fileSize}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                  {doc.status === "needs_review" && (
                    <Button
                      asChild
                      size="sm"
                      className="h-8 px-3 rounded-xl bg-amber-500 text-white hover:bg-amber-600 text-xs font-semibold gap-1.5"
                    >
                      <Link href={`/documents/${doc.id}`}>
                        <Edit3 className="w-3.5 h-3.5" />
                        Review Metadata
                      </Link>
                    </Button>
                  )}

                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="h-8 px-3 rounded-xl text-xs gap-1.5 border-border hover:bg-secondary"
                  >
                    <Link href={`/documents/${doc.id}`}>
                      <Eye className="w-3.5 h-3.5" />
                      Detail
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
            </Card>
          ))
        )}
      </div>
    </div>
  )
}

"use client"

import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FileText, ArrowRight, Eye, Clock, CheckCircle } from "lucide-react"
import Link from "next/link"

export interface RecentDoc {
  id: string
  title: string
  documentNumber: string
  category: string
  applicantName: string
  rtRw: string
  status: string
  fileType?: string
  createdAt?: string
}

interface RecentDocumentsProps {
  docs: RecentDoc[]
  viewAllHref?: string
}

function getStatusBadge(status: string) {
  switch (status) {
    case "active":
    case "archived":
      return (
        <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[11px] gap-1 font-medium">
          <CheckCircle className="w-3 h-3" />
          {status === "active" ? "Aktif" : "Terarsip"}
        </Badge>
      )
    case "needs_review":
      return (
        <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/20 text-[11px] gap-1 font-medium">
          <Clock className="w-3 h-3" />
          Perlu Review
        </Badge>
      )
    case "processing":
      return (
        <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20 text-[11px] gap-1 font-medium animate-pulse">
          <Clock className="w-3 h-3" />
          OCR Berjalan
        </Badge>
      )
    default:
      return (
        <Badge variant="outline" className="text-[11px] font-medium capitalize">
          {status || "Aktif"}
        </Badge>
      )
  }
}

function formatDate(dateStr?: string) {
  if (!dateStr) return "-"
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })
}

export function RecentDocuments({ docs, viewAllHref = "/documents" }: RecentDocumentsProps) {
  return (
    <Card
      className="p-5 rounded-2xl border border-border/80 shadow-sm hover:shadow-md transition-all duration-300 animate-slide-in-up"
      style={{ animationDelay: "400ms" }}
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base md:text-lg font-bold text-foreground">Arsip Dokumen Terbaru</h2>
          <p className="text-xs text-muted-foreground">Berkas masuk dan baru saja diproses ke dalam sistem</p>
        </div>
        <Button variant="ghost" size="sm" asChild className="text-xs text-primary hover:text-primary/80">
          <Link href={viewAllHref} className="flex items-center gap-1">
            Buka Semua Arsip
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </Button>
      </div>

      {docs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-muted-foreground gap-2">
          <FileText className="w-8 h-8 opacity-30" />
          <p className="text-xs">Belum ada dokumen yang diarsipkan.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="pb-3 pl-1">Dokumen &amp; Nomor Surat</th>
                <th className="pb-3 hidden md:table-cell">Kategori</th>
                <th className="pb-3 hidden sm:table-cell">Pemohon</th>
                <th className="pb-3">Tanggal</th>
                <th className="pb-3">Status</th>
                <th className="pb-3 pr-1 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-xs">
              {docs.map((doc) => (
                <tr key={doc.id} className="group hover:bg-secondary/50 transition-colors">
                  <td className="py-3 pl-1">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-[10px] shrink-0 group-hover:scale-105 transition-transform">
                        {doc.fileType ?? "DOC"}
                      </div>
                      <div className="max-w-[200px] sm:max-w-xs">
                        <Link
                          href={`/documents/${doc.id}`}
                          className="font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-1"
                        >
                          {doc.title}
                        </Link>
                        <p className="text-[11px] text-muted-foreground font-mono">{doc.documentNumber}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 hidden md:table-cell text-muted-foreground">
                    <span className="bg-muted px-2 py-0.5 rounded text-[11px]">{doc.category}</span>
                  </td>
                  <td className="py-3 hidden sm:table-cell">
                    <span className="font-medium text-foreground">{doc.applicantName}</span>
                    <span className="block text-[10px] text-muted-foreground">{doc.rtRw}</span>
                  </td>
                  <td className="py-3 text-muted-foreground whitespace-nowrap text-[11px]">
                    {formatDate(doc.createdAt)}
                  </td>
                  <td className="py-3 whitespace-nowrap">
                    {getStatusBadge(doc.status)}
                  </td>
                  <td className="py-3 pr-1 text-right whitespace-nowrap">
                    <Button
                      variant="ghost"
                      size="sm"
                      asChild
                      className="h-7 px-2 text-xs text-primary hover:bg-primary/10 rounded-lg"
                    >
                      <Link href={`/documents/${doc.id}`}>
                        <Eye className="w-3.5 h-3.5 mr-1" />
                        Detail
                      </Link>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}

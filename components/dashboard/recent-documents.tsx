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
        <Badge variant="outline" className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 text-[10px] gap-1 font-medium font-mono">
          <CheckCircle className="w-2.5 h-2.5" />
          {status === "active" ? "Aktif" : "Terarsip"}
        </Badge>
      )
    case "needs_review":
      return (
        <Badge variant="outline" className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20 text-[10px] gap-1 font-medium font-mono">
          <Clock className="w-2.5 h-2.5" />
          Perlu Review
        </Badge>
      )
    case "processing":
      return (
        <Badge variant="outline" className="bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20 text-[10px] gap-1 font-medium font-mono">
          <Clock className="w-2.5 h-2.5" />
          OCR Berjalan
        </Badge>
      )
    default:
      return (
        <Badge variant="outline" className="text-[10px] font-medium capitalize font-mono">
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
    <Card className="p-4 rounded-md border border-border bg-card shadow-2xs">
      <div className="flex items-center justify-between mb-3 pb-3 border-b border-border/60">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Arsip Dokumen Terbaru</h2>
          <p className="text-xs text-muted-foreground">Berkas masuk yang baru saja diproses ke dalam pangkalan data</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          asChild
          className="h-8 text-xs text-muted-foreground hover:bg-transparent hover:text-primary transition-colors"
        >
          <Link href={viewAllHref} className="flex items-center gap-1 font-medium no-underline">
            Buka Semua Arsip
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>

      {docs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-muted-foreground gap-2">
          <FileText className="w-8 h-8 opacity-25" />
          <p className="text-xs">Belum ada dokumen yang diarsipkan.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border text-[11px] font-medium text-muted-foreground uppercase tracking-wider bg-muted/30">
                <th className="py-2 pl-2">Dokumen &amp; No. Surat</th>
                <th className="py-2 hidden md:table-cell">Kategori</th>
                <th className="py-2 hidden sm:table-cell">Pemohon</th>
                <th className="py-2">Tanggal</th>
                <th className="py-2">Status</th>
                <th className="py-2 pr-2 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-xs">
              {docs.map((doc) => (
                <tr key={doc.id} className="hover:bg-muted/40 transition-colors">
                  <td className="py-2.5 pl-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded bg-secondary text-foreground border border-border flex items-center justify-center font-mono font-bold text-[9px] shrink-0">
                        {doc.fileType ?? "DOC"}
                      </div>
                      <div className="max-w-[200px] sm:max-w-xs">
                        <Link
                          href={`/documents/${doc.id}`}
                          className="font-medium text-foreground hover:text-primary transition-colors line-clamp-1"
                        >
                          {doc.title}
                        </Link>
                        <p className="text-[11px] text-muted-foreground font-mono truncate">{doc.documentNumber}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 hidden md:table-cell text-muted-foreground">
                    <span className="bg-muted px-1.5 py-0.5 rounded text-[11px] border border-border/40">{doc.category}</span>
                  </td>
                  <td className="py-2.5 hidden sm:table-cell">
                    <span className="font-medium text-foreground block">{doc.applicantName}</span>
                    <span className="text-[10px] text-muted-foreground font-mono">{doc.rtRw}</span>
                  </td>
                  <td className="py-2.5 text-muted-foreground whitespace-nowrap text-[11px] font-mono tabular-nums">
                    {formatDate(doc.createdAt)}
                  </td>
                  <td className="py-2.5 whitespace-nowrap">
                    {getStatusBadge(doc.status)}
                  </td>
                  <td className="py-2.5 pr-2 text-right whitespace-nowrap">
                    <Button
                      variant="ghost"
                      size="sm"
                      asChild
                      className="group h-7 rounded px-2 text-xs font-medium text-muted-foreground
  hover:bg-transparent hover:text-primary transition-colors duration-200"
                    >
                      <Link href={`/documents/${doc.id}`} className="flex items-center">
                        <Eye className="mr-1 h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110" />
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

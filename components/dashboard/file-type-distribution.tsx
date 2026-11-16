"use client"

import { Card } from "@/components/ui/card"
import { FileText } from "lucide-react"

export interface FileTypeStat {
  fileType: string
  count: number
  percentage: number
}

interface FileTypeDistributionProps {
  data: FileTypeStat[]
}

const FILE_TYPE_COLORS: Record<string, { bar: string; badge: string; dot: string }> = {
  PDF: { bar: "bg-red-600", badge: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20", dot: "bg-red-600" },
  PNG: { bar: "bg-teal-600", badge: "bg-teal-500/10 text-teal-700 dark:text-teal-400 border-teal-500/20", dot: "bg-teal-600" },
  JPG: { bar: "bg-amber-600", badge: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20", dot: "bg-amber-600" },
  JPEG: { bar: "bg-amber-600", badge: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20", dot: "bg-amber-600" },
  DOC: { bar: "bg-blue-600", badge: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20", dot: "bg-blue-600" },
  DOCX: { bar: "bg-blue-700", badge: "bg-blue-600/10 text-blue-800 dark:text-blue-300 border-blue-600/20", dot: "bg-blue-700" },
  XLS: { bar: "bg-emerald-600", badge: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20", dot: "bg-emerald-600" },
  XLSX: { bar: "bg-emerald-700", badge: "bg-emerald-600/10 text-emerald-800 dark:text-emerald-300 border-emerald-600/20", dot: "bg-emerald-700" },
}

function getColors(fileType: string) {
  return (
    FILE_TYPE_COLORS[fileType.toUpperCase()] ?? {
      bar: "bg-slate-600",
      badge: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20",
      dot: "bg-slate-600",
    }
  )
}

export function FileTypeDistribution({ data }: FileTypeDistributionProps) {
  if (data.length === 0) {
    return (
      <Card className="p-4 rounded-md border border-border bg-card shadow-2xs">
        <div className="mb-3 pb-3 border-b border-border/60">
          <h2 className="text-sm font-semibold text-foreground">Distribusi Format Arsip</h2>
          <p className="text-xs text-muted-foreground">Komposisi tipe berkas digital yang tersimpan</p>
        </div>
        <div className="flex flex-col items-center justify-center py-8 text-muted-foreground gap-2">
          <FileText className="w-8 h-8 opacity-25" />
          <p className="text-xs">Belum ada dokumen untuk dianalisis.</p>
        </div>
      </Card>
    )
  }

  return (
    <Card className="p-4 rounded-md border border-border bg-card shadow-2xs">
      <div className="mb-3 pb-3 border-b border-border/60">
        <h2 className="text-sm font-semibold text-foreground">Distribusi Format Arsip</h2>
        <p className="text-xs text-muted-foreground">Komposisi tipe berkas digital yang tersimpan</p>
      </div>

      {/* Stacked bar */}
      <div className="h-2 rounded bg-muted overflow-hidden flex mb-4 gap-0.5" title="Distribusi tipe file">
        {data.map((item) => {
          const colors = getColors(item.fileType)
          return (
            <div
              key={item.fileType}
              className={`h-full ${colors.bar} transition-all duration-300`}
              style={{ width: `${item.percentage}%` }}
              title={`${item.fileType}: ${item.percentage}% (${item.count} berkas)`}
            />
          )
        })}
      </div>

      {/* Legend list */}
      <div className="space-y-2">
        {data.map((item) => {
          const colors = getColors(item.fileType)
          return (
            <div key={item.fileType} className="flex items-center justify-between text-xs py-0.5">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-xs ${colors.dot}`} />
                <span className="font-mono font-medium text-foreground">{item.fileType}</span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                <span className="text-muted-foreground font-normal">{item.count} berkas</span>
                <span className="font-semibold text-foreground w-10 text-right">{item.percentage}%</span>
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}

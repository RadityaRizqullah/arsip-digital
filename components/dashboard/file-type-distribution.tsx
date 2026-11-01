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

const FILE_TYPE_COLORS: Record<string, { bar: string; badge: string }> = {
  PDF: { bar: "bg-rose-500", badge: "bg-rose-500/10 text-rose-600" },
  PNG: { bar: "bg-sky-500", badge: "bg-sky-500/10 text-sky-600" },
  JPG: { bar: "bg-amber-500", badge: "bg-amber-500/10 text-amber-600" },
  JPEG: { bar: "bg-amber-500", badge: "bg-amber-500/10 text-amber-600" },
  DOC: { bar: "bg-blue-500", badge: "bg-blue-500/10 text-blue-600" },
  DOCX: { bar: "bg-blue-600", badge: "bg-blue-600/10 text-blue-700" },
  XLS: { bar: "bg-emerald-500", badge: "bg-emerald-500/10 text-emerald-600" },
  XLSX: { bar: "bg-emerald-600", badge: "bg-emerald-600/10 text-emerald-700" },
}

function getColors(fileType: string) {
  return (
    FILE_TYPE_COLORS[fileType.toUpperCase()] ?? {
      bar: "bg-violet-500",
      badge: "bg-violet-500/10 text-violet-600",
    }
  )
}

export function FileTypeDistribution({ data }: FileTypeDistributionProps) {
  if (data.length === 0) {
    return (
      <Card
        className="p-5 rounded-2xl border border-border/80 shadow-sm hover:shadow-md transition-all duration-300 animate-slide-in-up"
        style={{ animationDelay: "300ms" }}
      >
        <div className="mb-4">
          <h2 className="text-base md:text-lg font-bold text-foreground">Distribusi Tipe File</h2>
          <p className="text-xs text-muted-foreground">Persentase jenis berkas yang tersimpan di sistem</p>
        </div>
        <div className="flex flex-col items-center justify-center py-8 text-muted-foreground gap-2">
          <FileText className="w-8 h-8 opacity-30" />
          <p className="text-xs">Belum ada dokumen untuk ditampilkan.</p>
        </div>
      </Card>
    )
  }

  return (
    <Card
      className="p-5 rounded-2xl border border-border/80 shadow-sm hover:shadow-md transition-all duration-300 animate-slide-in-up"
      style={{ animationDelay: "300ms" }}
    >
      <div className="mb-5">
        <h2 className="text-base md:text-lg font-bold text-foreground">Distribusi Tipe File</h2>
        <p className="text-xs text-muted-foreground">Persentase jenis berkas yang tersimpan di sistem</p>
      </div>

      {/* Legend pills */}
      <div className="flex flex-wrap gap-2 mb-5">
        {data.map((item) => {
          const colors = getColors(item.fileType)
          return (
            <span
              key={item.fileType}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${colors.badge}`}
            >
              <span className={`w-2 h-2 rounded-full ${colors.bar}`} />
              {item.fileType}
              <span className="opacity-70">{item.percentage}%</span>
            </span>
          )
        })}
      </div>

      {/* Stacked bar */}
      <div className="h-4 rounded-full overflow-hidden flex mb-5 gap-px" title="Distribusi tipe file">
        {data.map((item) => {
          const colors = getColors(item.fileType)
          return (
            <div
              key={item.fileType}
              className={`h-full ${colors.bar} transition-all duration-700`}
              style={{ width: `${item.percentage}%` }}
              title={`${item.fileType}: ${item.percentage}% (${item.count} dokumen)`}
            />
          )
        })}
      </div>

      {/* Rows */}
      <div className="space-y-3">
        {data.map((item) => {
          const colors = getColors(item.fileType)
          return (
            <div key={item.fileType} className="flex items-center gap-3">
              <span className={`text-[11px] font-bold w-12 shrink-0 px-1.5 py-0.5 rounded text-center ${colors.badge}`}>
                {item.fileType}
              </span>
              <div className="flex-1 h-2.5 rounded-full bg-muted overflow-hidden">
                <div
                  className={`h-full ${colors.bar} rounded-full transition-all duration-700`}
                  style={{ width: `${item.percentage}%` }}
                />
              </div>
              <div className="text-right shrink-0 min-w-[70px]">
                <span className="text-xs font-bold text-foreground">{item.percentage}%</span>
                <span className="text-[10px] text-muted-foreground ml-1.5">({item.count} dokumen)</span>
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}

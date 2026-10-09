"use client"

import { Card } from "@/components/ui/card"
import { useState } from "react"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts"
import { TrendingUp, FileCheck, Layers } from "lucide-react"

const monthlyArchiveData = [
  { month: "Agt", count: 120, label: "Agustus 2024" },
  { month: "Sep", count: 145, label: "September 2024" },
  { month: "Okt", count: 180, label: "Oktober 2024" },
  { month: "Nov", count: 210, label: "November 2024" },
  { month: "Des", count: 245, label: "Desember 2024" },
  { month: "Jan", count: 270, label: "Januari 2025" },
  { month: "Feb", count: 250, label: "Februari 2025" },
]

export function ArchiveAnalytics() {
  const [hoveredBar, setHoveredBar] = useState<number | null>(null)

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-foreground text-background px-3 py-2 rounded-xl text-xs font-semibold shadow-xl border border-border/20">
          <p className="font-bold text-primary-foreground">{payload[0].value} Dokumen</p>
          <p className="text-[10px] opacity-80">{payload[0].payload.label}</p>
        </div>
      )
    }
    return null
  }

  return (
    <Card
      className="p-5 rounded-2xl border border-border/80 shadow-sm hover:shadow-md transition-all duration-300 animate-slide-in-up"
      style={{ animationDelay: "500ms" }}
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base md:text-lg font-bold text-foreground">Tren Digitalisasi Arsip</h2>
          <p className="text-xs text-muted-foreground">Volume pengarsipan berkas 7 bulan terakhir</p>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-500/10 px-2 py-1 rounded-lg font-semibold">
          <TrendingUp className="w-3.5 h-3.5" />
          <span>+18.4% YoY</span>
        </div>
      </div>

      <div className="h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={monthlyArchiveData} onMouseMove={(state: any) => {
            if (state?.activeTooltipIndex !== undefined) {
              setHoveredBar(state.activeTooltipIndex)
            }
          }} onMouseLeave={() => setHoveredBar(null)}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.15} />
            <XAxis dataKey="month" stroke="currentColor" className="text-[11px] text-muted-foreground" tickLine={false} axisLine={false} />
            <YAxis stroke="currentColor" className="text-[11px] text-muted-foreground" tickLine={false} axisLine={false} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="count" radius={[6, 6, 0, 0]}>
              {monthlyArchiveData.map((_, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={hoveredBar === index ? "oklch(0.55 0.18 155)" : "oklch(0.42 0.15 155)"}
                  className="transition-all duration-300 cursor-pointer"
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-border/60 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <FileCheck className="w-3.5 h-3.5" />
          </div>
          <div>
            <p className="font-bold text-foreground">Rata-rata 202/Bln</p>
            <p className="text-[11px] text-muted-foreground">Laju digitalisasi arsip</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
            <Layers className="w-3.5 h-3.5" />
          </div>
          <div>
            <p className="font-bold text-foreground">98.6% Akurasi OCR</p>
            <p className="text-[11px] text-muted-foreground">Ekstraksi data otomatis</p>
          </div>
        </div>
      </div>
    </Card>
  )
}

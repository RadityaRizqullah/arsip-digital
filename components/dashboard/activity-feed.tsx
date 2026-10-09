"use client"

import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { MOCK_ACTIVITY_LOGS } from "@/lib/mock-data"
import { UploadCloud, CheckCircle2, Download, Edit3, Search, Clock, ArrowRight } from "lucide-react"
import Link from "next/link"

export function ActivityFeed() {
  const getActionIcon = (type: string) => {
    switch (type) {
      case "verify":
        return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
      case "upload":
        return <UploadCloud className="w-3.5 h-3.5 text-primary" />
      case "download":
        return <Download className="w-3.5 h-3.5 text-cyan-600" />
      case "edit":
        return <Edit3 className="w-3.5 h-3.5 text-amber-600" />
      default:
        return <Search className="w-3.5 h-3.5 text-purple-600" />
    }
  }

  const getActionBg = (type: string) => {
    switch (type) {
      case "verify":
        return "bg-emerald-500/10"
      case "upload":
        return "bg-primary/10"
      case "download":
        return "bg-cyan-500/10"
      case "edit":
        return "bg-amber-500/10"
      default:
        return "bg-purple-500/10"
    }
  }

  return (
    <Card
      className="p-5 rounded-2xl border border-border/80 shadow-sm hover:shadow-md transition-all duration-300 animate-slide-in-up"
      style={{ animationDelay: "600ms" }}
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base md:text-lg font-bold text-foreground">Aktivitas Pengguna</h2>
          <p className="text-xs text-muted-foreground">Log riwayat aksi petugas dan sistem arsip</p>
        </div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="w-3.5 h-3.5" />
          <span>Real-time</span>
        </div>
      </div>

      <div className="space-y-3">
        {MOCK_ACTIVITY_LOGS.map((item) => (
          <div
            key={item.id}
            className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-secondary/60 transition-all duration-200 border border-transparent hover:border-border/60"
          >
            <div
              className={`w-8 h-8 rounded-xl ${getActionBg(item.type)} flex items-center justify-center shrink-0 mt-0.5`}
            >
              {getActionIcon(item.type)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-xs text-foreground truncate">{item.user}</span>
                <span className="text-[10px] text-muted-foreground shrink-0">{item.timestamp}</span>
              </div>
              <p className="text-xs text-foreground/80 mt-0.5">
                <span className="text-primary font-medium">{item.action}</span>:{" "}
                <span className="font-medium text-foreground">{item.documentTitle}</span>
              </p>
              <p className="text-[10px] text-muted-foreground font-mono mt-0.5">{item.documentNumber}</p>
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}

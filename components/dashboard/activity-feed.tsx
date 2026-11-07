"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { UploadCloud, CheckCircle2, Download, Edit3, Search, Clock, ArrowRight, LogIn, Trash2, RotateCcw, UserCog, Loader2 } from "lucide-react"
import Link from "next/link"

interface AuditEntry {
  id: string
  createdAt: string
  userName: string
  role: string
  actionType: string
  actionName: string
  targetResource: string
}

function getActionIcon(type: string) {
  switch (type) {
    case "upload":   return <UploadCloud className="w-3.5 h-3.5 text-primary" />
    case "edit":     return <Edit3 className="w-3.5 h-3.5 text-amber-600" />
    case "download": return <Download className="w-3.5 h-3.5 text-cyan-600" />
    case "delete":   return <Trash2 className="w-3.5 h-3.5 text-destructive" />
    case "restore":  return <RotateCcw className="w-3.5 h-3.5 text-emerald-600" />
    case "login":    return <LogIn className="w-3.5 h-3.5 text-blue-500" />
    case "user_management": return <UserCog className="w-3.5 h-3.5 text-purple-600" />
    default:         return <Search className="w-3.5 h-3.5 text-purple-600" />
  }
}

function getActionBg(type: string) {
  switch (type) {
    case "upload":   return "bg-primary/10"
    case "edit":     return "bg-amber-500/10"
    case "download": return "bg-cyan-500/10"
    case "delete":   return "bg-destructive/10"
    case "restore":  return "bg-emerald-500/10"
    case "login":    return "bg-blue-500/10"
    case "user_management": return "bg-purple-500/10"
    default:         return "bg-purple-500/10"
  }
}

function timeAgo(isoDate: string): string {
  const diff = Date.now() - new Date(isoDate).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return "baru saja"
  if (mins < 60) return `${mins} menit lalu`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs} jam lalu`
  const days = Math.floor(hrs / 24)
  return `${days} hari lalu`
}

export function ActivityFeed() {
  const [logs, setLogs] = useState<AuditEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch("/api/audit-logs?limit=5")
      .then((r) => r.json())
      .then((d) => { if (d.success) setLogs(d.logs) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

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
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" asChild className="text-xs text-primary hover:text-primary/80">
            <Link href="/admin/audit-log" className="flex items-center gap-1">
              Lihat Semua
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </div>
      ) : logs.length === 0 ? (
        <div className="py-8 text-center text-xs text-muted-foreground">
          <Clock className="w-8 h-8 mx-auto mb-2 opacity-40" />
          Belum ada aktivitas yang tercatat.
        </div>
      ) : (
        <div className="space-y-3">
          {logs.map((log) => (
            <div
              key={log.id}
              className="flex items-start gap-3 p-0.5"
            >
              <div className={`w-7 h-7 rounded-lg ${getActionBg(log.actionType)} flex items-center justify-center shrink-0 mt-0.5`}>
                {getActionIcon(log.actionType)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-foreground truncate">{log.actionName}</p>
                <p className="text-[11px] text-muted-foreground truncate">{log.targetResource}</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[10px] font-medium text-foreground/70">{log.userName}</span>
                  <span className="text-[10px] text-muted-foreground">·</span>
                  <span className="text-[10px] text-muted-foreground">{timeAgo(log.createdAt)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

"use client"

import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ShieldCheck, ArrowRight, User, Clock, Activity } from "lucide-react"
import Link from "next/link"

export interface RecentAuditLogItem {
  id: string
  createdAt: string
  userName: string
  role?: string
  actionType: string
  actionName: string
  targetResource: string
  ipAddress?: string
}

interface RecentAuditLogsProps {
  logs: RecentAuditLogItem[]
  viewAllHref?: string
}

function formatRelativeTime(dateStr?: string) {
  if (!dateStr) return "-"
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr

  const now = new Date()
  const diffMinutes = Math.floor((now.getTime() - d.getTime()) / 60000)

  if (diffMinutes < 1) return "Baru saja"
  if (diffMinutes < 60) return `${diffMinutes} mnt lalu`
  const diffHours = Math.floor(diffMinutes / 60)
  if (diffHours < 24) return `${diffHours} jam lalu`
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
}

function getActionBadge(actionType: string) {
  const upper = actionType.toUpperCase()
  if (upper.includes("CREATE") || upper.includes("UPLOAD") || upper.includes("TAMBAH")) {
    return <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[10px] font-medium">Buat/Unggah</Badge>
  }
  if (upper.includes("DELETE") || upper.includes("HAPUS")) {
    return <Badge className="bg-rose-500/10 text-rose-600 border-rose-500/20 text-[10px] font-medium">Hapus</Badge>
  }
  if (upper.includes("UPDATE") || upper.includes("EDIT")) {
    return <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20 text-[10px] font-medium">Ubah</Badge>
  }
  if (upper.includes("LOGIN") || upper.includes("AUTH")) {
    return <Badge className="bg-purple-500/10 text-purple-600 border-purple-500/20 text-[10px] font-medium">Autentikasi</Badge>
  }
  return <Badge variant="outline" className="text-[10px] font-medium">{actionType}</Badge>
}

export function RecentAuditLogs({ logs, viewAllHref = "/admin/audit-log" }: RecentAuditLogsProps) {
  return (
    <Card className="p-4 rounded-md border border-border bg-card shadow-2xs">
      <div className="flex items-center justify-between mb-3 pb-3 border-b border-border/60">
        <div>
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-primary" />
            Aktivitas Audit Sistem Terbaru
          </h2>
          <p className="text-xs text-muted-foreground">
            Rekam jejak tindakan pegawai, autentikasi, dan perubahan arsip
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          asChild
          className="h-8 text-xs font-medium text-muted-foreground hover:bg-transparent hover:text-primary transition-colors duration-200"
        >
          <Link href={viewAllHref} className="flex items-center gap-1">
            Lihat Semua Log
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </Button>
      </div>

      {logs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-muted-foreground gap-2">
          <ShieldCheck className="w-8 h-8 opacity-25" />
          <p className="text-xs">Belum ada aktivitas audit tercatat.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {logs.map((log) => (
            <div
              key={log.id}
              className="flex items-start justify-between gap-3 p-2.5 rounded-md bg-muted/30 hover:bg-muted/60 transition-colors border border-border text-xs"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-6 h-6 rounded bg-secondary text-primary border border-border/60 flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-3 h-3" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-foreground truncate">{log.userName || "Sistem"}</span>
                    {log.role && (
                      <span className="text-[10px] px-1 py-0.2 rounded bg-secondary text-muted-foreground uppercase font-mono">
                        {log.role}
                      </span>
                    )}
                    {getActionBadge(log.actionType || log.actionName)}
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">
                    {log.actionName} {log.targetResource && `• ${log.targetResource}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 text-[11px] text-muted-foreground font-mono shrink-0 mt-0.5 tabular-nums">
                <Clock className="w-3 h-3" />
                <span>{formatRelativeTime(log.createdAt)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

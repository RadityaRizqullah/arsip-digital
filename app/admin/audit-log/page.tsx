"use client"

import { useState, useEffect } from "react"
import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { AdminHeader } from "@/components/admin/admin-header"
import {
  ShieldCheck,
  Search,
  Filter,
  Calendar,
  User,
  CheckCircle2,
  AlertTriangle,
  Info,
  FileSpreadsheet,
  Printer,
  Eye,
  RefreshCw,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"

interface AuditLog {
  id: string
  timestamp: string
  user: string
  role: string
  ipAddress: string
  actionType: string
  actionName: string
  targetResource: string
  details: string
  status: "SUCCESS" | "WARNING" | "INFO"
}

export default function AdminAuditLogPage() {
  const { toast } = useToast()
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [actionTypeFilter, setActionTypeFilter] = useState<string>("all")
  const [userFilter, setUserFilter] = useState<string>("all")

  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null)

  useEffect(() => {
    loadLogs()
  }, [])

  const loadLogs = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (searchQuery) params.set("search", searchQuery)
      if (actionTypeFilter !== "all") params.set("actionType", actionTypeFilter)
      if (userFilter !== "all") params.set("user", userFilter)
      const res = await fetch(`/api/audit-logs?${params.toString()}`)
      const data = await res.json()
      if (data.success) {
        setLogs(data.logs.map((l: any) => ({
          id: String(l.id),
          timestamp: new Date(l["createdAt"]).toLocaleString("id-ID"),
          user: `${l["userName"]} (${l.role})`,
          role: l.role,
          ipAddress: l["ipAddress"],
          actionType: l["actionType"],
          actionName: l["actionName"],
          targetResource: l["targetResource"],
          details: l.details,
          status: l.status as "SUCCESS" | "WARNING" | "INFO",
        })))
      } else {
        toast({ variant: "destructive", title: "Gagal memuat log audit", description: data.error ?? "Silakan coba lagi." })
      }
    } catch (e) {
      toast({ variant: "destructive", title: "Gagal memuat log audit", description: "Silakan coba lagi." })
    } finally {
      setLoading(false)
    }
  }

  const filteredLogs = logs.filter((log) => {
    const matchSearch =
      log.actionName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.user.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.targetResource.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.details.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.ipAddress.includes(searchQuery)

    const matchAction = actionTypeFilter === "all" || log.actionType === actionTypeFilter
    const matchUser = userFilter === "all" || log.user.toLowerCase().includes(userFilter.toLowerCase())

    return matchSearch && matchAction && matchUser
  })

  const handleExportCSV = () => {
    const headers = ["Waktu", "Pengguna", "Peran", "IP Address", "Jenis Aksi", "Nama Aksi", "Target", "Detail", "Status"]
    const rows = filteredLogs.map((l) => [
      l.timestamp, l.user, l.role, l.ipAddress, l.actionType, l.actionName, l.targetResource, l.details, l.status,
    ])
    const escape = (s: string) => `"${String(s).replace(/"/g, '""')}"`
    const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\r\n")
    const bom = "\uFEFF"
    const blob = new Blob([bom + csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast({ title: "Ekspor Berhasil", description: `${filteredLogs.length} catatan audit telah diunduh sebagai CSV.` })
  }

  const handlePrintLog = () => {
    const rows = filteredLogs.map((l, i) =>
      `<tr>
        <td>${i + 1}</td>
        <td>${l.timestamp}</td>
        <td>${l.user}</td>
        <td>${l.actionName}</td>
        <td>${l.targetResource}</td>
        <td>${l.details}</td>
        <td style="color:${l.status === "SUCCESS" ? "green" : l.status === "WARNING" ? "orange" : "blue"}">${l.status}</td>
      </tr>`
    ).join("")
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Log Audit</title>
    <style>body{font-family:Arial,sans-serif;font-size:11px}h2{text-align:center;margin-bottom:4px}
    p.subtitle{text-align:center;color:#555;margin-bottom:12px;font-size:10px}
    table{width:100%;border-collapse:collapse}
    th{background:#1e3a5f;color:#fff;padding:5px 4px;text-align:left;font-size:10px}
    td{padding:4px;border-bottom:1px solid #ddd;font-size:10px}
    tr:nth-child(even) td{background:#f5f5f5}
    @media print{@page{size:landscape;margin:10mm}}</style></head>
    <body><h2>Log Audit Sistem E-Arsip Kelurahan</h2>
    <p class="subtitle">Dicetak pada: ${new Date().toLocaleString("id-ID")} &nbsp;|&nbsp; Total: ${filteredLogs.length} catatan</p>
    <table><thead><tr><th>#</th><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Target</th><th>Detail</th><th>Status</th></tr></thead>
    <tbody>${rows}</tbody></table></body></html>`
    const win = window.open("", "_blank")
    if (win) { win.document.write(html); win.document.close(); win.focus(); win.print() }
  }

  const uniqueUsers = Array.from(new Set(logs.map((l) => l.user.split(",")[0])))

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <AdminSidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <AdminHeader
          title="Log Audit & Rekam Jejak Sistem"
          description="Pencatatan real-time seluruh interaksi pegawai: pengunggahan, penyuntingan metadata, unduhan berkas rahasia, dan login sistem."
          badgeText="Audit Trail"
          actions={
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrintLog}
                className="h-9 text-xs rounded-xl border-border bg-card gap-1.5"
              >
                <Printer className="w-4 h-4 text-muted-foreground" />
                Cetak Laporan
              </Button>
              <Button
                size="sm"
                onClick={handleExportCSV}
                className="h-9 text-xs bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl gap-1.5 shadow-xs"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Export CSV / Excel
              </Button>
            </div>
          }
        />

        <Card className="border border-border/80 shadow-xs bg-card mb-5">
          <CardContent className="p-3 sm:p-4 space-y-3">
            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari aktivitas, nama pegawai, target dokumen, atau alamat IP..."
                  className="pl-9 pr-4 h-9 bg-background border-border rounded-xl text-xs sm:text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 shrink-0 sm:w-80">
                <Select value={actionTypeFilter} onValueChange={setActionTypeFilter}>
                  <SelectTrigger className="h-9 text-xs rounded-xl bg-background border-border">
                    <SelectValue placeholder="Tipe Aksi" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="all">Semua Aksi</SelectItem>
                    <SelectItem value="upload">Upload / Unggah</SelectItem>
                    <SelectItem value="edit">Edit Metadata</SelectItem>
                    <SelectItem value="download">Unduh Dokumen</SelectItem>
                    <SelectItem value="delete">Hapus / Trash</SelectItem>
                    <SelectItem value="restore">Pulihkan / Restore</SelectItem>
                    <SelectItem value="login">Login / Autentikasi</SelectItem>
                    <SelectItem value="user_management">Hak Akses Pegawai</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={userFilter} onValueChange={setUserFilter}>
                  <SelectTrigger className="h-9 text-xs rounded-xl bg-background border-border">
                    <SelectValue placeholder="Pegawai" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="all">Semua Pegawai</SelectItem>
                    {uniqueUsers.map((u) => (
                      <SelectItem key={u} value={u}>
                        {u}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-border/60 text-xs text-muted-foreground">
              <div>
                Menampilkan <strong className="text-foreground">{filteredLogs.length}</strong> catatan aktivitas
              </div>
              {(searchQuery || actionTypeFilter !== "all" || userFilter !== "all") && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("")
                    setActionTypeFilter("all")
                    setUserFilter("all")
                    loadLogs()
                  }}
                  className="h-7 text-xs text-destructive hover:bg-destructive/10 p-1"
                >
                  <RefreshCw className="w-3 h-3 mr-1" />
                  Reset Filter
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="border border-border/80 shadow-xs bg-card">
          <CardContent className="p-0">
            {loading ? (
              <div className="py-16 text-center text-xs text-muted-foreground">Memuat...</div>
            ) : filteredLogs.length === 0 ? (
              <div className="text-center py-16 px-4">
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-3 text-muted-foreground">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-foreground">Log Audit Kosong</h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">Belum ada aktivitas yang tercatat dalam sistem saat ini.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted/60 text-muted-foreground border-b border-border">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Waktu & Tanggal</th>
                      <th className="px-3 py-3 font-semibold">Pegawai & Peran</th>
                      <th className="px-3 py-3 font-semibold">Jenis Aktivitas</th>
                      <th className="px-3 py-3 font-semibold">Target Dokumen / Sumber Daya</th>
                      <th className="px-3 py-3 font-semibold">Alamat IP</th>
                      <th className="px-3 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {filteredLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] text-muted-foreground">
                          {log.timestamp}
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-semibold text-foreground">{log.user}</div>
                          <div className="text-[10px] text-muted-foreground">{log.role}</div>
                        </td>
                        <td className="px-3 py-3">
                          {log.actionType === "upload" && (
                            <Badge className="bg-primary/10 text-primary border-primary/20 text-[10px]">
                              Unggah Arsip
                            </Badge>
                          )}
                          {log.actionType === "edit" && (
                            <Badge className="bg-blue-500/10 text-blue-700 border-blue-500/20 text-[10px]">
                              Ubah Data
                            </Badge>
                          )}
                          {log.actionType === "download" && (
                            <Badge className="bg-indigo-500/10 text-indigo-700 border-indigo-500/20 text-[10px]">
                              Unduh Berkas
                            </Badge>
                          )}
                          {log.actionType === "delete" && (
                            <Badge className="bg-destructive/10 text-destructive border-destructive/20 text-[10px]">
                              Hapus Berkas
                            </Badge>
                          )}
                          {log.actionType === "restore" && (
                            <Badge className="bg-emerald-500/10 text-emerald-700 border-emerald-500/20 text-[10px]">
                              Pulihkan Arsip
                            </Badge>
                          )}
                          {log.actionType === "login" && (
                            <Badge className="bg-secondary text-foreground text-[10px]">
                              Login Pegawai
                            </Badge>
                          )}
                          {log.actionType === "user_management" && (
                            <Badge className="bg-purple-500/10 text-purple-700 border-purple-500/20 text-[10px]">
                              Hak Akses
                            </Badge>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-medium text-foreground max-w-xs truncate" title={log.targetResource}>
                            {log.targetResource}
                          </div>
                          <div className="text-[11px] text-muted-foreground line-clamp-1 max-w-xs mt-0.5">
                            {log.details}
                          </div>
                        </td>
                        <td className="px-3 py-3 font-mono text-[11px] text-muted-foreground">
                          {log.ipAddress}
                        </td>
                        <td className="px-3 py-3">
                          {log.status === "SUCCESS" && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                              <CheckCircle2 className="w-3 h-3" />
                              Sukses
                            </span>
                          )}
                          {log.status === "WARNING" && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 bg-amber-500/10 px-2 py-0.5 rounded-full">
                              <AlertTriangle className="w-3 h-3" />
                              Peringatan
                            </span>
                          )}
                          {log.status === "INFO" && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600 bg-blue-500/10 px-2 py-0.5 rounded-full">
                              <Info className="w-3 h-3" />
                              Info
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="w-7 h-7 hover:bg-secondary rounded-lg"
                            title="Inspeksi Detail Log"
                            onClick={() => setSelectedLog(log)}
                          >
                            <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Dialog open={!!selectedLog} onOpenChange={(open) => !open && setSelectedLog(null)}>
          <DialogContent className="sm:max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-primary" />
                Detail Rekam Jejak Audit Log
              </DialogTitle>
              <DialogDescription className="text-xs">
                Informasi forensik aktivitas pengguna dan catatan integritas keamanan data.
              </DialogDescription>
            </DialogHeader>

            {selectedLog && (
              <div className="space-y-3 pt-2 text-xs">
                <div className="p-3 bg-muted/40 rounded-xl space-y-2 border border-border">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-muted-foreground">ID: {selectedLog.id}</span>
                    <span className="font-mono text-[11px] text-muted-foreground">{selectedLog.timestamp}</span>
                  </div>
                  <p className="font-bold text-sm text-foreground">{selectedLog.actionName}</p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-2.5 bg-muted/20 rounded-xl border border-border">
                    <span className="text-[10px] text-muted-foreground uppercase font-semibold">Pegawai / Aparatur</span>
                    <p className="font-bold text-foreground mt-0.5">{selectedLog.user}</p>
                    <p className="text-muted-foreground text-[11px]">{selectedLog.role}</p>
                  </div>
                  <div className="p-2.5 bg-muted/20 rounded-xl border border-border">
                    <span className="text-[10px] text-muted-foreground uppercase font-semibold">Jaringan / Perangkat</span>
                    <p className="font-mono font-bold text-foreground mt-0.5">{selectedLog.ipAddress}</p>
                    <p className="text-muted-foreground text-[11px]">Intranet Kelurahan Duren Tiga</p>
                  </div>
                </div>

                <div className="p-2.5 bg-muted/20 rounded-xl border border-border space-y-1">
                  <span className="text-[10px] text-muted-foreground uppercase font-semibold">Target Sumber Daya</span>
                  <p className="font-medium text-foreground">{selectedLog.targetResource}</p>
                </div>

                <div className="p-2.5 bg-muted/20 rounded-xl border border-border space-y-1">
                  <span className="text-[10px] text-muted-foreground uppercase font-semibold">Keterangan / Parameter Payload</span>
                  <p className="text-foreground leading-relaxed font-mono text-[11px] bg-background p-2 rounded-lg border border-border">
                    {selectedLog.details}
                  </p>
                </div>

                <DialogFooter className="pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedLog(null)}
                    className="rounded-xl text-xs w-full"
                  >
                    Tutup
                  </Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </main>
    </div>
  )
}
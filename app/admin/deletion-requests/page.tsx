"use client"

import { useState, useEffect, useCallback } from "react"
import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { AdminHeader } from "@/components/admin/admin-header"
import {
  ShieldAlert,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  User,
  FileText,
  AlertTriangle,
  RotateCcw,
  Trash2,
  Calendar,
  Layers,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"

interface DeletionRequestItem {
  id: string
  documentId: string
  requestedBy: string
  approvedBy: string | null
  reason: string
  status: "pending" | "approved" | "rejected" | "completed"
  requestedAt: string
  reviewedAt: string | null
  document: {
    id: string
    title: string
    documentNumber: string
    category: string
    year: number
    fileType: string
    fileSize: string
    storagePath: string | null
    deletionStatus: string
    uploadedBy: string
    createdAt: string
  }
  requester: {
    id: string
    name: string
    identifier: string
    role: string
    department: string
  }
  approver: {
    id: string
    name: string
    identifier: string
    role: string
  } | null
}

export default function DeletionRequestsPage() {
  const { toast } = useToast()
  const [requests, setRequests] = useState<DeletionRequestItem[]>([])
  const [counts, setCounts] = useState({ pending: 0, completed: 0, rejected: 0, all: 0 })
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<string>("pending")
  const [searchQuery, setSearchQuery] = useState("")

  // Modals state
  const [approveTarget, setApproveTarget] = useState<DeletionRequestItem | null>(null)
  const [rejectTarget, setRejectTarget] = useState<DeletionRequestItem | null>(null)
  const [rejectReason, setRejectReason] = useState("")
  const [actionLoading, setActionLoading] = useState(false)

  const loadRequests = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (statusFilter !== "all") params.set("status", statusFilter)
      if (searchQuery.trim()) params.set("search", searchQuery.trim())

      const res = await fetch(`/api/admin/deletion-requests?${params.toString()}`)
      const data = await res.json()
      if (data.success) {
        setRequests(data.requests || [])
        if (data.counts) setCounts(data.counts)
      } else {
        toast({
          variant: "destructive",
          title: "Gagal memuat data",
          description: data.error ?? "Terjadi kesalahan.",
        })
      }
    } catch {
      toast({
        variant: "destructive",
        title: "Koneksi bermasalah",
        description: "Tidak dapat terhubung ke server.",
      })
    } finally {
      setLoading(false)
    }
  }, [statusFilter, searchQuery, toast])

  useEffect(() => {
    loadRequests()
  }, [loadRequests])

  const handleApprove = async () => {
    if (!approveTarget) return
    setActionLoading(true)
    try {
      const res = await fetch(`/api/admin/deletion-requests/${approveTarget.id}/approve`, {
        method: "POST",
      })
      const data = await res.json()
      if (res.ok && data.success) {
        toast({
          title: "Penghapusan Permanen Berhasil Disetujui",
          description: `Dokumen "${approveTarget.document.title}" dan seluruh file fisik di storage telah dimusnahkan.`,
        })
        setApproveTarget(null)
        loadRequests()
      } else {
        toast({
          variant: "destructive",
          title: "Persetujuan Gagal",
          description: data.error || "Gagal menyetujui penghapusan permanen.",
        })
      }
    } catch {
      toast({
        variant: "destructive",
        title: "Kesalahan Jaringan",
        description: "Gagal memproses persetujuan penghapusan.",
      })
    } finally {
      setActionLoading(false)
    }
  }

  const handleReject = async () => {
    if (!rejectTarget) return
    setActionLoading(true)
    try {
      const res = await fetch(`/api/admin/deletion-requests/${rejectTarget.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: rejectReason }),
      })
      const data = await res.json()
      if (res.ok && data.success) {
        toast({
          title: "Permintaan Penghapusan Ditolak",
          description: `Dokumen "${rejectTarget.document.title}" telah dipulihkan ke status aktif.`,
        })
        setRejectTarget(null)
        setRejectReason("")
        loadRequests()
      } else {
        toast({
          variant: "destructive",
          title: "Penolakan Gagal",
          description: data.error || "Gagal menolak permintaan penghapusan.",
        })
      }
    } catch {
      toast({
        variant: "destructive",
        title: "Kesalahan Jaringan",
        description: "Gagal memproses penolakan.",
      })
    } finally {
      setActionLoading(false)
    }
  }

  const handleRestore = async (reqItem: DeletionRequestItem) => {
    try {
      const res = await fetch(`/api/admin/deletion-requests/${reqItem.id}/restore`, {
        method: "POST",
      })
      const data = await res.json()
      if (res.ok && data.success) {
        toast({
          title: "Dokumen Berhasil Dipulihkan",
          description: `Dokumen "${reqItem.document.title}" kini kembali aktif dan dapat diakses.`,
        })
        loadRequests()
      } else {
        toast({
          variant: "destructive",
          title: "Pemulihan Gagal",
          description: data.error || "Gagal memulihkan dokumen.",
        })
      }
    } catch {
      toast({
        variant: "destructive",
        title: "Kesalahan Jaringan",
        description: "Gagal menghubungi server.",
      })
    }
  }

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <AdminSidebar />
      </div>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden lg:pl-64">
        <AdminHeader title="Persetujuan Hapus Dokumen" description="Kelola permintaan penghapusan dokumen" />

        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 space-y-6">
          {/* Header Banner */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-6 h-6 text-amber-500" />
                <h1 className="text-2xl font-bold tracking-tight">Persetujuan Hapus Dokumen</h1>
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                Tinjau dan kelola permintaan penghapusan dokumen dari pegawai dan admin.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="px-3 py-1 bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-300">
                {counts.pending} Menunggu Persetujuan
              </Badge>
            </div>
          </div>

          {/* Filter and Search Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <Tabs
              value={statusFilter}
              onValueChange={setStatusFilter}
              className="w-full sm:w-auto"
            >
              <TabsList className="grid grid-cols-4 w-full sm:w-auto">
                <TabsTrigger value="pending" className="text-xs">
                  Pending ({counts.pending})
                </TabsTrigger>
                <TabsTrigger value="completed" className="text-xs">
                  Dihapus ({counts.completed})
                </TabsTrigger>
                <TabsTrigger value="rejected" className="text-xs">
                  Ditolak ({counts.rejected})
                </TabsTrigger>
                <TabsTrigger value="all" className="text-xs">
                  Semua ({counts.all})
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Cari judul, nomor, pemohon..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9"
              />
            </div>
          </div>

          {/* List of Requests */}
          {loading ? (
            <div className="text-center py-16 space-y-3">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm text-muted-foreground">Memuat data permintaan penghapusan...</p>
            </div>
          ) : requests.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-3">
                  <CheckCircle2 className="w-6 h-6 text-muted-foreground" />
                </div>
                <h3 className="font-semibold text-base mb-1">Tidak Ada Permintaan Penghapusan</h3>
                <p className="text-sm text-muted-foreground max-w-md">
                  {statusFilter === "pending"
                    ? "Semua dokumen aman. Tidak ada pengajuan penghapusan yang menunggu persetujuan saat ini."
                    : "Tidak ditemukan catatan permintaan penghapusan sesuai filter pencarian."}
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {requests.map((item) => {
                const isPending = item.status === "pending"
                const isCompleted = item.status === "completed"
                const isRejected = item.status === "rejected"

                return (
                  <Card key={item.id} className="transition-all hover:border-primary/40">
                    <CardHeader className="pb-3">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <CardTitle className="text-base font-semibold leading-tight">
                              {item.document?.title || "Dokumen Tidak Diketahui"}
                            </CardTitle>
                            {isPending && (
                              <Badge className="bg-amber-500 hover:bg-amber-600 text-white border-0 text-[11px]">
                                Menunggu Persetujuan
                              </Badge>
                            )}
                            {isCompleted && (
                              <Badge variant="destructive" className="text-[11px]">
                                Dihapus Permanen
                              </Badge>
                            )}
                            {isRejected && (
                              <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white border-0 text-[11px]">
                                Ditolak & Dipulihkan
                              </Badge>
                            )}
                          </div>
                          <CardDescription className="flex items-center gap-3 text-xs flex-wrap">
                            <span className="flex items-center gap-1 font-mono">
                              <FileText className="w-3.5 h-3.5" />
                              {item.document?.documentNumber || "Tanpa Nomor"}
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <Layers className="w-3.5 h-3.5" />
                              {item.document?.category || "-"}
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5" />
                              Tahun {item.document?.year || "-"}
                            </span>
                          </CardDescription>
                        </div>

                        {/* Action buttons for pending */}
                        {isPending && (
                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/20"
                              onClick={() => {
                                setRejectTarget(item)
                                setRejectReason("")
                              }}
                            >
                              <XCircle className="w-4 h-4 mr-1.5" />
                              Tolak & Pulihkan
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => setApproveTarget(item)}
                            >
                              <Trash2 className="w-4 h-4 mr-1.5" />
                              Setujui Hapus Permanen
                            </Button>
                          </div>
                        )}

                        {/* Restore button if rejected or pending_deletion */}
                        {!isPending && isRejected && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleRestore(item)}
                            className="text-xs"
                          >
                            <RotateCcw className="w-3.5 h-3.5 mr-1" />
                            Verifikasi Status Aktif
                          </Button>
                        )}
                      </div>
                    </CardHeader>

                    <CardContent className="pt-0 space-y-3">
                      {/* Reason box */}
                      <div className="bg-muted/50 rounded-lg p-3 border border-border/60 text-xs">
                        <span className="font-semibold text-muted-foreground block mb-0.5">
                          Alasan Pengajuan Penghapusan:
                        </span>
                        <p className="text-foreground italic">"{item.reason}"</p>
                      </div>

                      {/* Requester info & meta */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-muted-foreground gap-2 pt-1 border-t border-border/40">
                        <div className="flex items-center gap-2">
                          <User className="w-3.5 h-3.5 text-primary" />
                          <span>
                            Diajukan oleh: <strong className="text-foreground">{item.requester?.name || "Pegawai"}</strong>
                            {item.requester?.role && ` (${item.requester.role.toUpperCase()})`}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 font-mono text-[11px]">
                          <Clock className="w-3.5 h-3.5" />
                          {new Date(item.requestedAt).toLocaleString("id-ID", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </div>
                      </div>

                      {/* Approver / Reviewer info if reviewed */}
                      {item.reviewedAt && (
                        <div className="text-[11px] text-muted-foreground bg-background/50 rounded px-2 py-1 border border-border/30 flex items-center justify-between">
                          <span>
                            Ditinjau oleh: <strong>{item.approver?.name || "Admin"}</strong>
                          </span>
                          <span>
                            Waktu: {new Date(item.reviewedAt).toLocaleString("id-ID", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })}
                          </span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </main>
      </div>

      {/* Confirmation Dialog: Approve Permanent Deletion */}
      <Dialog open={!!approveTarget} onOpenChange={(open) => !open && setApproveTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="w-10 h-10 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mb-2">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <DialogTitle className="text-destructive">Persetujuan Penghapusan Permanen</DialogTitle>
            <DialogDescription className="space-y-2 pt-2 text-sm text-foreground">
              <p>
                Anda akan menyetujui pemusnahan dokumen:
              </p>
              <div className="p-3 bg-muted rounded-md text-xs font-mono space-y-1">
                <div><strong>Judul:</strong> {approveTarget?.document?.title}</div>
                <div><strong>Nomor:</strong> {approveTarget?.document?.documentNumber || "-"}</div>
                <div><strong>Alasan:</strong> {approveTarget?.reason}</div>
              </div>
              <p className="text-destructive font-medium">
                Peringatan: Seluruh folder dan file fisik di <code>storage/documents/{approveTarget?.document?.id}/</code> akan dihapus permanen dari disk. Tindakan ini tidak dapat dibatalkan.
              </p>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setApproveTarget(null)}
              disabled={actionLoading}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={handleApprove}
              disabled={actionLoading}
            >
              {actionLoading ? "Memusnahkan Berkas..." : "Ya, Musnahkan Permanen"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog: Reject & Restore */}
      <Dialog open={!!rejectTarget} onOpenChange={(open) => !open && setRejectTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-2">
              <RotateCcw className="w-5 h-5" />
            </div>
            <DialogTitle>Tolak Penghapusan & Pulihkan Dokumen</DialogTitle>
            <DialogDescription className="space-y-2 pt-2 text-sm">
              <p>
                Permintaan penghapusan dokumen "{rejectTarget?.document?.title}" akan ditolak. Dokumen akan dipulihkan ke status aktif dan dapat diakses kembali oleh pengguna.
              </p>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <label className="text-xs font-medium text-foreground">
              Catatan Penolakan (Opsional):
            </label>
            <Textarea
              placeholder="Contoh: Dokumen masih aktif digunakan sebagai arsip retensi."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={3}
              className="text-xs"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setRejectTarget(null)}
              disabled={actionLoading}
            >
              Batal
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={handleReject}
              disabled={actionLoading}
            >
              {actionLoading ? "Menyimpan..." : "Tolak & Pulihkan Dokumen"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

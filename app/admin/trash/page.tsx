"use client"

import { useState, useEffect, useCallback } from "react"
import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { AdminHeader } from "@/components/admin/admin-header"
import {
  Trash2,
  RotateCcw,
  AlertTriangle,
  Search,
  FileText,
  Clock,
  User,
  ShieldAlert,
  CheckCircle2,
  Flame,
  XCircle,
  Layers,
  ShieldCheck,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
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

interface TrashDocument {
  id: string
  title: string
  documentNumber: string
  category: string
  deletedAt: string
  deletedBy: string
  reason: string
  originalDate: string
  fileSize: string
  fileType: string
  deletionStatus: string
  hasPendingRequest: boolean
  isCompleted: boolean
  deletionRequest?: {
    id: string
    status: string
    requestedBy: string
    reason: string
    requestedAt: string
    reviewedAt?: string
    requester?: {
      id: string
      name: string
      role: string
      department: string
    }
    approver?: {
      id: string
      name: string
      role: string
    }
  }
}

interface TrashCounts {
  all: number
  pending: number
  trash: number
  completed: number
}

export default function AdminTrashPage() {
  const { toast } = useToast()
  const [trashDocs, setTrashDocs] = useState<TrashDocument[]>([])
  const [counts, setCounts] = useState<TrashCounts>({ all: 0, pending: 0, trash: 0, completed: 0 })
  const [searchQuery, setSearchQuery] = useState("")
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<string>("all")

  const [restoreTarget, setRestoreTarget] = useState<TrashDocument | null>(null)
  const [permanentTarget, setPermanentTarget] = useState<TrashDocument | null>(null)
  const [isEmptyTrashOpen, setIsEmptyTrashOpen] = useState(false)

  // Deletion request modals
  const [approveTarget, setApproveTarget] = useState<TrashDocument | null>(null)
  const [rejectTarget, setRejectTarget] = useState<TrashDocument | null>(null)
  const [rejectReason, setRejectReason] = useState("")
  const [actionLoading, setActionLoading] = useState(false)

  const loadTrash = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (statusFilter !== "all") params.set("status", statusFilter)
      if (searchQuery.trim()) params.set("search", searchQuery.trim())

      const res = await fetch(`/api/trash?${params.toString()}`)
      const data = await res.json()

      if (data.success) {
        if (data.counts) setCounts(data.counts)

        const docs: TrashDocument[] = (data.trash || []).map((d: any) => {
          const req = d.deletionRequests?.[0] || null
          const isCompleted = d.deletionStatus === "deleted" || req?.status === "completed"
          const hasPending = d.deletionStatus === "pending_deletion" && req?.status === "pending"

          return {
            id: d.id,
            title: d.title,
            documentNumber: d.documentNumber || "-",
            category: d.category || "-",
            deletedAt: d.deletedAt ? new Date(d.deletedAt).toLocaleString("id-ID") : "-",
            deletedBy: d.deletedBy || req?.approver?.name || req?.requester?.name || "Sistem",
            reason: d.deleteReason || req?.reason || "Tidak ada catatan",
            originalDate: d.createdAt ? new Date(d.createdAt).toLocaleDateString("id-ID") : "-",
            fileSize: d.fileSize || "-",
            fileType: d.fileType || "PDF",
            deletionStatus: d.deletionStatus,
            hasPendingRequest: hasPending,
            isCompleted: isCompleted,
            deletionRequest: req
              ? {
                  id: req.id,
                  status: req.status,
                  requestedBy: req.requestedBy,
                  reason: req.reason,
                  requestedAt: req.requestedAt ? new Date(req.requestedAt).toLocaleString("id-ID") : "-",
                  reviewedAt: req.reviewedAt ? new Date(req.reviewedAt).toLocaleString("id-ID") : undefined,
                  requester: req.requester,
                  approver: req.approver,
                }
              : undefined,
          }
        })
        setTrashDocs(docs)
      } else {
        toast({ variant: "destructive", title: "Gagal memuat data", description: data.error })
      }
    } catch {
      toast({ variant: "destructive", title: "Gagal memuat data", description: "Periksa koneksi jaringan." })
    } finally {
      setLoading(false)
    }
  }, [statusFilter, searchQuery, toast])

  useEffect(() => {
    loadTrash()
  }, [loadTrash])

  const handleRestore = async () => {
    if (!restoreTarget) return
    try {
      const res = await fetch("/api/trash", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: restoreTarget.id }),
      })
      const data = await res.json()
      if (res.ok && data.success) {
        toast({
          title: "Dokumen Berhasil Dipulihkan",
          description: `Arsip "${restoreTarget.title}" telah dikembalikan ke status aktif.`,
        })
        setRestoreTarget(null)
        loadTrash()
      } else {
        toast({ variant: "destructive", title: "Gagal memulihkan", description: data.error })
      }
    } catch {
      toast({ variant: "destructive", title: "Gagal memulihkan", description: "Silakan coba lagi." })
    }
  }

  const handlePermanentDelete = async () => {
    if (!permanentTarget) return
    try {
      const res = await fetch("/api/trash", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: permanentTarget.id }),
      })
      const data = await res.json()
      if (res.ok && data.success) {
        toast({
          variant: "destructive",
          title: "Dokumen Dihapus Permanen",
          description: `Berkas "${permanentTarget.title}" telah dimusnahkan.`,
        })
        setPermanentTarget(null)
        loadTrash()
      } else {
        toast({ variant: "destructive", title: "Gagal menghapus", description: data.error })
      }
    } catch {
      toast({ variant: "destructive", title: "Gagal menghapus", description: "Silakan coba lagi." })
    }
  }

  const handleEmptyTrash = async () => {
    try {
      const docsToDelete = trashDocs.filter((d) => !d.hasPendingRequest && !d.isCompleted)
      for (const d of docsToDelete) {
        await fetch("/api/trash", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: d.id }),
        })
      }
      toast({
        variant: "destructive",
        title: "Tempat Sampah Dikosongkan",
        description: `${docsToDelete.length} berkas karantina telah dimusnahkan permanen.`,
      })
      setIsEmptyTrashOpen(false)
      loadTrash()
    } catch {
      toast({ variant: "destructive", title: "Gagal mengosongkan", description: "Silakan coba lagi." })
    }
  }

  const handleApprove = async () => {
    if (!approveTarget || !approveTarget.deletionRequest) return
    setActionLoading(true)
    try {
      const res = await fetch(`/api/admin/deletion-requests/${approveTarget.deletionRequest.id}/approve`, {
        method: "POST",
      })
      const data = await res.json()
      if (res.ok && data.success) {
        toast({
          title: "Pemusnahan Berhasil Disetujui",
          description: `Dokumen "${approveTarget.title}" dan seluruh file fisik di storage telah dimusnahkan.`,
        })
        setApproveTarget(null)
        loadTrash()
      } else {
        toast({
          variant: "destructive",
          title: "Persetujuan Gagal",
          description: data.error || "Gagal menyetujui pemusnahan permanen.",
        })
      }
    } catch {
      toast({
        variant: "destructive",
        title: "Kesalahan Jaringan",
        description: "Gagal memproses persetujuan.",
      })
    } finally {
      setActionLoading(false)
    }
  }

  const handleReject = async () => {
    if (!rejectTarget || !rejectTarget.deletionRequest) return
    setActionLoading(true)
    try {
      const res = await fetch(`/api/admin/deletion-requests/${rejectTarget.deletionRequest.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: rejectReason }),
      })
      const data = await res.json()
      if (res.ok && data.success) {
        toast({
          title: "Permintaan Penghapusan Ditolak",
          description: `Dokumen "${rejectTarget.title}" telah dipulihkan ke status aktif.`,
        })
        setRejectTarget(null)
        setRejectReason("")
        loadTrash()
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

  const activeQuarantineCount = counts.trash

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <AdminSidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <AdminHeader
          title="Tempat Sampah & Persetujuan Hapus"
          description="Pusat kendali dokumen karantina, antrean persetujuan penghapusan staf, dan riwayat pemusnahan berkas digital."
          badgeText="Trash Management"
          actions={
            activeQuarantineCount > 0 && (
              <Button
                variant="destructive"
                onClick={() => setIsEmptyTrashOpen(true)}
                className="h-9 text-xs sm:text-sm rounded-xl gap-1.5 shadow-xs"
              >
                <Flame className="w-4 h-4" />
                Kosongkan Karantina ({activeQuarantineCount})
              </Button>
            )
          }
        />

        {/* Notice Card */}
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 mb-5 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-0.5">
            <p className="font-bold text-amber-900 dark:text-amber-200">
              Kebijakan Retensi & Pemusnahan Berkas
            </p>
            <p className="text-muted-foreground leading-relaxed">
              Dokumen dengan permohonan staf membutuhkan persetujuan Administrator sebelum dimusnahkan. Dokumen dalam status <strong>Selesai</strong> telah dimusnahkan berkas fisiknya dari storage dan tersimpan sebagai jejak audit permanen.
            </p>
          </div>
        </div>

        {/* Tabs & Search Filter */}
        <Card className="border border-border/80 shadow-xs bg-card mb-5">
          <CardContent className="p-3 sm:p-4 space-y-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <Tabs
                value={statusFilter}
                onValueChange={setStatusFilter}
                className="w-full sm:w-auto"
              >
                <TabsList className="grid grid-cols-2 sm:grid-cols-4 w-full sm:w-auto">
                  <TabsTrigger value="all" className="text-xs">
                    Semua ({counts.all})
                  </TabsTrigger>
                  <TabsTrigger value="pending" className="text-xs">
                    <ShieldAlert className="w-3 h-3 mr-1 text-amber-500" />
                    Pending ({counts.pending})
                  </TabsTrigger>
                  <TabsTrigger value="trash" className="text-xs">
                    <Trash2 className="w-3 h-3 mr-1 text-sky-500" />
                    Karantina ({counts.trash})
                  </TabsTrigger>
                  <TabsTrigger value="completed" className="text-xs">
                    <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-500" />
                    Selesai ({counts.completed})
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari arsip, nomor surat, alasan, atau petugas..."
                  className="pl-9 pr-4 h-9 bg-background border-border rounded-xl text-xs sm:text-sm"
                />
              </div>
            </div>

            {counts.pending > 0 && (
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-2.5 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <p className="text-xs text-foreground">
                  <strong className="font-semibold">{counts.pending} permohonan penghapusan</strong> menunggu keputusan persetujuan Anda.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Document List Card */}
        <Card className="border border-border/80 shadow-xs bg-card">
          <CardContent className="p-0">
            {loading ? (
              <div className="py-16 text-center text-xs text-muted-foreground">Memuat data arsip terhapus...</div>
            ) : trashDocs.length === 0 ? (
              <div className="text-center py-16 px-4">
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-3 text-muted-foreground">
                  <Trash2 className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-foreground">
                  {statusFilter === "pending"
                    ? "Tidak Ada Permintaan Penghapusan"
                    : statusFilter === "trash"
                    ? "Tempat Sampah Karantina Kosong"
                    : statusFilter === "completed"
                    ? "Belum Ada Dokumen yang Telah Dimusnahkan"
                    : "Tempat Sampah Kosong"}
                </h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                  {statusFilter === "pending"
                    ? "Tidak ada permohonan penghapusan yang menunggu persetujuan admin."
                    : statusFilter === "trash"
                    ? "Tidak ada dokumen yang berada dalam masa karantina 30 hari."
                    : statusFilter === "completed"
                    ? "Belum ada dokumen yang riwayat pemusnahannya tercatat."
                    : "Tidak ada dokumen arsip dalam kategori ini."}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border/60">
                {trashDocs.map((doc) => (
                  <div key={doc.id} className="p-4 sm:p-5 hover:bg-muted/30 transition-colors">
                    {/* Header Row */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-3">
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-semibold text-foreground leading-tight">
                            {doc.title}
                          </h3>
                          {doc.hasPendingRequest ? (
                            <Badge className="bg-amber-500 hover:bg-amber-600 text-white border-0 text-[10px]">
                              Menunggu Persetujuan
                            </Badge>
                          ) : doc.isCompleted ? (
                            <Badge
                              variant="outline"
                              className="bg-muted text-muted-foreground border-border text-[10px] gap-1 font-medium"
                            >
                              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                              Dimusnahkan / Selesai
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="bg-sky-500/10 text-sky-600 border-sky-500/20 text-[10px] font-medium"
                            >
                              Karantina (30 Hari)
                            </Badge>
                          )}
                        </div>

                        <div className="flex items-center gap-2.5 text-xs text-muted-foreground flex-wrap">
                          <span className="flex items-center gap-1 font-mono">
                            <FileText className="w-3.5 h-3.5" />
                            {doc.documentNumber}
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <Layers className="w-3.5 h-3.5" />
                            {doc.category}
                          </span>
                          <span>•</span>
                          <span className="text-[11px] font-mono">{doc.fileType} • {doc.fileSize}</span>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center gap-2 shrink-0">
                        {doc.hasPendingRequest ? (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 text-xs border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 rounded-xl gap-1"
                              onClick={() => {
                                setRejectTarget(doc)
                                setRejectReason("")
                              }}
                            >
                              <XCircle className="w-3.5 h-3.5" /> Tolak & Pulihkan
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              className="h-8 text-xs rounded-xl gap-1"
                              onClick={() => setApproveTarget(doc)}
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Setujui Hapus Permanen
                            </Button>
                          </>
                        ) : doc.isCompleted ? (
                          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-muted border border-border/60 text-[11px] text-muted-foreground">
                            <ShieldCheck className="w-3.5 h-3.5 text-muted-foreground" />
                            <span>Arsip Dimusnahkan (Read-only)</span>
                          </div>
                        ) : (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 text-xs border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 rounded-xl gap-1"
                              onClick={() => setRestoreTarget(doc)}
                            >
                              <RotateCcw className="w-3.5 h-3.5" /> Pulihkan
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 text-xs text-destructive hover:bg-destructive/10 rounded-xl gap-1"
                              onClick={() => setPermanentTarget(doc)}
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Hapus Permanen
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Reason Box */}
                    <div className="bg-muted/40 rounded-xl p-3 border border-border/50 text-xs mb-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-muted-foreground text-[11px]">
                          {doc.hasPendingRequest
                            ? "Alasan Pengajuan Penghapusan:"
                            : doc.isCompleted
                            ? "Alasan Pemusnahan Dokumen:"
                            : "Alasan Penghapusan (Karantina):"}
                        </span>
                      </div>
                      <p className="text-foreground italic">"{doc.reason}"</p>
                    </div>

                    {/* Metadata Footer */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-muted-foreground gap-2 pt-2 border-t border-border/40">
                      <div className="flex items-center gap-2 flex-wrap">
                        <User className="w-3.5 h-3.5 text-primary" />
                        {doc.hasPendingRequest && doc.deletionRequest ? (
                          <span>
                            Diajukan oleh: <strong className="text-foreground">{doc.deletionRequest.requester?.name || "Staf"}</strong>
                            {doc.deletionRequest.requester?.role && ` (${doc.deletionRequest.requester.role.toUpperCase()})`}
                          </span>
                        ) : doc.isCompleted && doc.deletionRequest ? (
                          <span>
                            Diajukan oleh: <strong className="text-foreground">{doc.deletionRequest.requester?.name || "-"}</strong>
                            {" • Disetujui pemusnahan oleh: "}
                            <strong className="text-foreground">{doc.deletionRequest.approver?.name || doc.deletedBy}</strong>
                          </span>
                        ) : (
                          <span>
                            Dihapus oleh: <strong className="text-foreground">{doc.deletedBy}</strong>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{doc.isCompleted && doc.deletionRequest?.reviewedAt ? doc.deletionRequest.reviewedAt : doc.deletedAt}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Restore Dialog */}
        <Dialog open={!!restoreTarget} onOpenChange={(open) => !open && setRestoreTarget(null)}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                <RotateCcw className="w-5 h-5" /> Pulihkan Dokumen Arsip?
              </DialogTitle>
              <DialogDescription className="text-xs">
                Dokumen akan dikembalikan ke daftar arsip aktif dan dapat diakses kembali oleh seluruh staf pelayanan.
              </DialogDescription>
            </DialogHeader>

            {restoreTarget && (
              <div className="space-y-3 pt-2 text-xs">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-foreground">
                  <p className="font-bold text-xs">{restoreTarget.title}</p>
                  <p className="text-[11px] font-mono text-muted-foreground mt-0.5">{restoreTarget.documentNumber}</p>
                </div>

                <DialogFooter className="pt-2 gap-2">
                  <Button variant="outline" size="sm" onClick={() => setRestoreTarget(null)} className="rounded-xl text-xs">
                    Batal
                  </Button>
                  <Button size="sm" onClick={handleRestore} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs gap-1.5">
                    <RotateCcw className="w-3.5 h-3.5" /> Ya, Pulihkan Sekarang
                  </Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Permanent Delete Dialog (for quarantined documents) */}
        <Dialog open={!!permanentTarget} onOpenChange={(open) => !open && setPermanentTarget(null)}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-destructive flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" /> Hapus Permanen Dokumen Ini?
              </DialogTitle>
              <DialogDescription className="text-xs">
                Tindakan ini bersifat permanen dan tidak dapat dibatalkan. Berkas digital dan riwayat OCR akan dihapus sepenuhnya dari server.
              </DialogDescription>
            </DialogHeader>

            {permanentTarget && (
              <div className="space-y-3 pt-2 text-xs">
                <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-foreground">
                  <p className="font-bold text-xs">{permanentTarget.title}</p>
                  <p className="text-[11px] font-mono text-muted-foreground mt-0.5">{permanentTarget.documentNumber}</p>
                </div>

                <DialogFooter className="pt-2 gap-2">
                  <Button variant="outline" size="sm" onClick={() => setPermanentTarget(null)} className="rounded-xl text-xs">
                    Batal
                  </Button>
                  <Button variant="destructive" size="sm" onClick={handlePermanentDelete} className="rounded-xl text-xs gap-1.5">
                    <Trash2 className="w-3.5 h-3.5" /> Ya, Hapus Permanen
                  </Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Empty Trash Dialog */}
        <Dialog open={isEmptyTrashOpen} onOpenChange={setIsEmptyTrashOpen}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-destructive flex items-center gap-2">
                <Flame className="w-5 h-5" /> Kosongkan Seluruh Tempat Sampah Karantina?
              </DialogTitle>
              <DialogDescription className="text-xs">
                Anda akan menghapus permanen {activeQuarantineCount} berkas karantina. Berkas yang telah disetujui pemusnahannya tidak terpengaruh.
              </DialogDescription>
            </DialogHeader>

            <DialogFooter className="pt-3 gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsEmptyTrashOpen(false)} className="rounded-xl text-xs">
                Batal
              </Button>
              <Button variant="destructive" size="sm" onClick={handleEmptyTrash} className="rounded-xl text-xs gap-1.5">
                <Flame className="w-3.5 h-3.5" /> Hapus Semua Sekarang
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Approve Deletion Dialog */}
        <Dialog open={!!approveTarget} onOpenChange={(open) => !open && setApproveTarget(null)}>
          <DialogContent className="max-w-md rounded-2xl">
            <DialogHeader>
              <div className="w-10 h-10 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mb-2">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <DialogTitle className="text-destructive">Persetujuan Pemusnahan Permanen</DialogTitle>
              <div className="space-y-2 pt-2 text-sm text-muted-foreground">
                <p>Anda akan menyetujui pemusnahan berkas arsip:</p>
                <div className="p-3 bg-muted rounded-xl text-xs font-mono space-y-1">
                  <div><strong>Judul:</strong> {approveTarget?.title}</div>
                  <div><strong>Nomor:</strong> {approveTarget?.documentNumber || "-"}</div>
                  <div><strong>Alasan:</strong> {approveTarget?.deletionRequest?.reason}</div>
                  <div><strong>Diajukan oleh:</strong> {approveTarget?.deletionRequest?.requester?.name}</div>
                </div>
                <p className="text-destructive font-medium text-xs">
                  Peringatan: Seluruh berkas fisik di server storage akan dihapus permanen.
                </p>
              </div>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" onClick={() => setApproveTarget(null)} disabled={actionLoading}>
                Batal
              </Button>
              <Button variant="destructive" onClick={handleApprove} disabled={actionLoading}>
                {actionLoading ? "Memusnahkan Berkas..." : "Ya, Setujui Pemusnahan"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Reject Dialog */}
        <Dialog open={!!rejectTarget} onOpenChange={(open) => !open && setRejectTarget(null)}>
          <DialogContent className="max-w-md rounded-2xl">
            <DialogHeader>
              <div className="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-2">
                <RotateCcw className="w-5 h-5" />
              </div>
              <DialogTitle>Tolak Permohonan & Pulihkan Arsip</DialogTitle>
              <DialogDescription className="text-sm">
                Permohonan penghapusan dokumen "{rejectTarget?.title}" akan ditolak dan dokumen dipulihkan ke status aktif.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2 py-2">
              <label className="text-xs font-medium text-foreground">
                Alasan Penolakan (Wajib diisi):
              </label>
              <Textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Contoh: Dokumen masih sah dan dibutuhkan untuk keperluan administrasi..."
                rows={3}
                className="text-xs rounded-xl"
              />
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" onClick={() => setRejectTarget(null)} disabled={actionLoading}>
                Batal
              </Button>
              <Button
                onClick={handleReject}
                disabled={actionLoading || !rejectReason.trim()}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {actionLoading ? "Memproses..." : "Tolak & Pulihkan Dokumen"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  )
}

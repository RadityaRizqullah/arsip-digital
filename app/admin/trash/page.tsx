"use client"

import { useState, useEffect } from "react"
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
  Calendar,
  CheckCircle2,
  Flame,
  XCircle,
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
  fileType: "PDF" | "JPG" | "PNG"
  deletionStatus: string
  hasPendingRequest?: boolean
  deletionRequest?: {
    id: string
    requestedBy: string
    reason: string
    requestedAt: string
    requester: {
      id: string
      name: string
      role: string
      department: string
    }
  }
}

export default function AdminTrashPage() {
  const { toast } = useToast()
  const [trashDocs, setTrashDocs] = useState<TrashDocument[]>([])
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

  useEffect(() => {
    loadTrash()
  }, [])

  const loadTrash = async () => {
    setLoading(true)
    try {
      // Load trash documents
      const trashRes = await fetch("/api/trash")
      const trashData = await trashRes.json()
      
      // Load deletion requests
      const requestsRes = await fetch("/api/admin/deletion-requests?status=pending")
      const requestsData = await requestsRes.json()
      
      if (trashData.success) {
        const docs = trashData.trash.map((d: any) => {
          // Find matching deletion request
          const request = requestsData.success 
            ? requestsData.requests.find((r: any) => r.documentId === d.id && r.status === "pending")
            : null

          return {
            id: d.id,
            title: d.title,
            documentNumber: d["documentNumber"],
            category: d.category,
            deletedAt: new Date(d["deletedAt"]).toLocaleString("id-ID"),
            deletedBy: d["deletedBy"] ?? "Sistem",
            reason: d["deleteReason"] || "Tidak ada catatan",
            originalDate: new Date(d["createdAt"]).toLocaleDateString("id-ID"),
            fileSize: d["fileSize"] || "-",
            fileType: (d["fileType"] as "PDF" | "JPG" | "PNG") || "PDF",
            deletionStatus: d["deletionStatus"],
            hasPendingRequest: !!request,
            deletionRequest: request ? {
              id: request.id,
              requestedBy: request.requestedBy,
              reason: request.reason,
              requestedAt: request.requestedAt,
              requester: request.requester,
            } : undefined,
          }
        })
        setTrashDocs(docs)
      }
    } catch (e) {
      toast({ variant: "destructive", title: "Gagal memuat trash", description: "Silakan coba lagi." })
    } finally {
      setLoading(false)
    }
  }

  const handleRestore = async () => {
    if (!restoreTarget) return
    try {
      await fetch("/api/trash", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: restoreTarget.id }),
      })
      toast({ title: "Dokumen Berhasil Dipulihkan", description: `Arsip "${restoreTarget.title}" telah dikembalikan.` })
      setRestoreTarget(null)
      loadTrash()
    } catch {
      toast({ variant: "destructive", title: "Gagal memulihkan", description: "Silakan coba lagi." })
    }
  }

  const handlePermanentDelete = async () => {
    if (!permanentTarget) return
    try {
      await fetch("/api/trash", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: permanentTarget.id }),
      })
      toast({ variant: "destructive", title: "Dokumen Dihapus Permanen", description: `Berkas "${permanentTarget.title}" telah dimusnahkan.` })
      setPermanentTarget(null)
      loadTrash()
    } catch {
      toast({ variant: "destructive", title: "Gagal menghapus", description: "Silakan coba lagi." })
    }
  }

  const handleEmptyTrash = async () => {
    try {
      const docsToDeleted = trashDocs.filter(d => !d.hasPendingRequest).map((d) => ({ id: d.id }))
      for (const d of docsToDeleted) {
        await fetch("/api/trash", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: d.id }),
        })
      }
      toast({ variant: "destructive", title: "Tempat Sampah Dikosongkan", description: `Semua berkas tanpa pending request telah dimusnahkan.` })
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
          title: "Penghapusan Permanen Berhasil Disetujui",
          description: `Dokumen "${approveTarget.title}" dan seluruh file fisik di storage telah dimusnahkan.`,
        })
        setApproveTarget(null)
        loadTrash()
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

  const pendingRequestDocs = trashDocs.filter(d => d.hasPendingRequest)
  const regularTrashDocs = trashDocs.filter(d => !d.hasPendingRequest)

  const filteredPendingDocs = pendingRequestDocs.filter((d) =>
    d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.documentNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.reason.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.deletedBy.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const filteredTrashDocs = regularTrashDocs.filter((d) =>
    d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.documentNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.reason.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.deletedBy.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const displayDocs = statusFilter === "pending" ? filteredPendingDocs : 
                      statusFilter === "trash" ? filteredTrashDocs :
                      [...filteredPendingDocs, ...filteredTrashDocs]

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <AdminSidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <AdminHeader
          title="Tempat Sampah & Persetujuan Hapus"
          description="Kelola permintaan penghapusan dokumen dan berkas di tempat sampah. Dokumen dapat dipulihkan atau dimusnahkan secara permanen."
          badgeText="Trash & Deletion Requests"
          actions={
            regularTrashDocs.length > 0 && (
              <Button
                variant="destructive"
                onClick={() => setIsEmptyTrashOpen(true)}
                className="h-9 text-xs sm:text-sm rounded-xl gap-1.5 shadow-xs"
              >
                <Flame className="w-4 h-4" />
                Kosongkan Tempat Sampah
              </Button>
            )
          }
        />

        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 mb-5 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-0.5">
            <p className="font-bold text-amber-900 dark:text-amber-200">Perhatian Kebijakan Retensi Berkas Terhapus</p>
            <p className="text-muted-foreground leading-relaxed">
              Dokumen dengan permintaan penghapusan memerlukan persetujuan admin sebelum dimusnahkan permanen. Dokumen lainnya dalam tempat sampah akan otomatis diarsipkan dalam masa karantina 30 hari sesuai prosedur kearsipan digital Pemda.
            </p>
          </div>
        </div>

        {/* Filter Tabs */}
        <Card className="border border-border/80 shadow-xs bg-card mb-5">
          <CardContent className="p-3 sm:p-4 space-y-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <Tabs
                value={statusFilter}
                onValueChange={setStatusFilter}
                className="w-full sm:w-auto"
              >
                <TabsList className="grid grid-cols-3 w-full sm:w-auto">
                  <TabsTrigger value="all" className="text-xs">
                    Semua ({trashDocs.length})
                  </TabsTrigger>
                  <TabsTrigger value="pending" className="text-xs">
                    <ShieldAlert className="w-3 h-3 mr-1" />
                    Pending ({pendingRequestDocs.length})
                  </TabsTrigger>
                  <TabsTrigger value="trash" className="text-xs">
                    <Trash2 className="w-3 h-3 mr-1" />
                    Trash ({regularTrashDocs.length})
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari dokumen terhapus, nomor surat, atau alasan..."
                  className="pl-9 pr-4 h-9 bg-background border-border rounded-xl text-xs sm:text-sm"
                />
              </div>
            </div>

            {pendingRequestDocs.length > 0 && (
              <div className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-2.5 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <p className="text-xs text-foreground">
                  <strong className="font-semibold">{pendingRequestDocs.length} permintaan penghapusan</strong> menunggu persetujuan Anda
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border border-border/80 shadow-xs bg-card">
          <CardContent className="p-0">
            {loading ? (
              <div className="py-16 text-center text-xs text-muted-foreground">Memuat...</div>
            ) : displayDocs.length === 0 ? (
              <div className="text-center py-16 px-4">
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-3 text-muted-foreground">
                  <Trash2 className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-foreground">
                  {statusFilter === "pending" ? "Tidak Ada Permintaan Penghapusan" : "Tempat Sampah Kosong"}
                </h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                  {statusFilter === "pending" 
                    ? "Tidak ada dokumen yang menunggu persetujuan penghapusan saat ini."
                    : "Tidak ada dokumen arsip yang sedang berada di tempat sampah saat ini."}
                </p>
              </div>
            ) : (
              <div className="space-y-0">
                {displayDocs.map((doc, idx) => (
                  <div 
                    key={doc.id} 
                    className={`p-4 hover:bg-muted/30 transition-colors ${idx !== displayDocs.length - 1 ? 'border-b border-border/60' : ''}`}
                  >
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-3">
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-semibold text-foreground leading-tight">
                            {doc.title}
                          </h3>
                          {doc.hasPendingRequest && (
                            <Badge className="bg-amber-500 hover:bg-amber-600 text-white border-0 text-[11px]">
                              Menunggu Persetujuan
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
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
                          <span className="text-[11px]">{doc.fileSize}</span>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center gap-2 shrink-0">
                        {doc.hasPendingRequest ? (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 text-[11px] border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 rounded-lg gap-1"
                              onClick={() => {
                                setRejectTarget(doc)
                                setRejectReason("")
                              }}
                            >
                              <XCircle className="w-3 h-3" /> Tolak & Pulihkan
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              className="h-7 text-[11px] rounded-lg gap-1"
                              onClick={() => setApproveTarget(doc)}
                            >
                              <Trash2 className="w-3 h-3" /> Setujui Hapus Permanen
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 text-[11px] border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 rounded-lg gap-1"
                              onClick={() => setRestoreTarget(doc)}
                            >
                              <RotateCcw className="w-3 h-3" /> Pulihkan
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 text-[11px] text-destructive hover:bg-destructive/10 rounded-lg gap-1"
                              onClick={() => setPermanentTarget(doc)}
                            >
                              <Trash2 className="w-3 h-3" /> Hapus Permanen
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Reason Box */}
                    {doc.hasPendingRequest && doc.deletionRequest ? (
                      <div className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-3 text-xs mb-3">
                        <span className="font-semibold text-foreground block mb-0.5">
                          Alasan Pengajuan Penghapusan:
                        </span>
                        <p className="text-foreground italic">"{doc.deletionRequest.reason}"</p>
                      </div>
                    ) : (
                      <div className="bg-muted/50 rounded-lg p-3 border border-border/60 text-xs mb-3">
                        <span className="font-semibold text-muted-foreground block mb-0.5">
                          Alasan Penghapusan:
                        </span>
                        <p className="text-foreground italic">"{doc.reason}"</p>
                      </div>
                    )}

                    {/* Meta Info */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-muted-foreground gap-2 pt-2 border-t border-border/40">
                      <div className="flex items-center gap-2">
                        <User className="w-3.5 h-3.5 text-primary" />
                        {doc.hasPendingRequest && doc.deletionRequest ? (
                          <span>
                            Diajukan oleh: <strong className="text-foreground">{doc.deletionRequest.requester.name}</strong>
                            {doc.deletionRequest.requester.role && ` (${doc.deletionRequest.requester.role.toUpperCase()})`}
                          </span>
                        ) : (
                          <span>
                            Dihapus oleh: <strong className="text-foreground">{doc.deletedBy}</strong>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 font-mono text-[11px]">
                        <Clock className="w-3.5 h-3.5" />
                        {doc.deletedAt}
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
              <DialogDescription className="text-xs">Dokumen akan dikembalikan ke daftar arsip aktif dan dapat diakses kembali oleh seluruh staf pelayanan.</DialogDescription>
            </DialogHeader>

            {restoreTarget && (
              <div className="space-y-3 pt-2 text-xs">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-foreground">
                  <p className="font-bold text-xs">{restoreTarget.title}</p>
                  <p className="text-[11px] font-mono text-muted-foreground mt-0.5">{restoreTarget.documentNumber}</p>
                </div>

                <DialogFooter className="pt-2 gap-2">
                  <Button variant="outline" size="sm" onClick={() => setRestoreTarget(null)} className="rounded-xl text-xs">Batal</Button>
                  <Button size="sm" onClick={handleRestore} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs gap-1.5">
                    <RotateCcw className="w-3.5 h-3.5" /> Ya, Pulihkan Sekarang
                  </Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Permanent Delete Dialog */}
        <Dialog open={!!permanentTarget} onOpenChange={(open) => !open && setPermanentTarget(null)}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-destructive flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" /> Hapus Permanen Dokumen Ini?
              </DialogTitle>
              <DialogDescription className="text-xs">Tindakan ini bersifat permanen dan tidak dapat dibatalkan. Berkas digital dan riwayat OCR akan dihapus sepenuhnya dari server.</DialogDescription>
            </DialogHeader>

            {permanentTarget && (
              <div className="space-y-3 pt-2 text-xs">
                <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-foreground">
                  <p className="font-bold text-xs">{permanentTarget.title}</p>
                  <p className="text-[11px] font-mono text-muted-foreground mt-0.5">{permanentTarget.documentNumber}</p>
                </div>

                <DialogFooter className="pt-2 gap-2">
                  <Button variant="outline" size="sm" onClick={() => setPermanentTarget(null)} className="rounded-xl text-xs">Batal</Button>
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
                <Flame className="w-5 h-5" /> Kosongkan Seluruh Tempat Sampah?
              </DialogTitle>
              <DialogDescription className="text-xs">Anda akan menghapus secara permanen seluruh ({regularTrashDocs.length}) berkas yang ada di tempat sampah (kecuali yang menunggu persetujuan). Seluruh data tidak dapat dipulihkan kembali.</DialogDescription>
            </DialogHeader>

            <DialogFooter className="pt-3 gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsEmptyTrashOpen(false)} className="rounded-xl text-xs">Batal</Button>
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
              <DialogTitle className="text-destructive">Persetujuan Penghapusan Permanen</DialogTitle>
              <DialogDescription className="space-y-2 pt-2 text-sm text-foreground">
                <p>
                  Anda akan menyetujui pemusnahan dokumen:
                </p>
                <div className="p-3 bg-muted rounded-md text-xs font-mono space-y-1">
                  <div><strong>Judul:</strong> {approveTarget?.title}</div>
                  <div><strong>Nomor:</strong> {approveTarget?.documentNumber || "-"}</div>
                  <div><strong>Alasan:</strong> {approveTarget?.deletionRequest?.reason}</div>
                  <div><strong>Diajukan oleh:</strong> {approveTarget?.deletionRequest?.requester.name}</div>
                </div>
                <p className="text-destructive font-medium">
                  Peringatan: Seluruh folder dan file fisik di <code>storage/trash/{approveTarget?.id}/</code> akan dihapus permanen dari disk. Tindakan ini tidak dapat dibatalkan.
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

        {/* Reject & Restore Dialog */}
        <Dialog open={!!rejectTarget} onOpenChange={(open) => !open && setRejectTarget(null)}>
          <DialogContent className="max-w-md rounded-2xl">
            <DialogHeader>
              <div className="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-2">
                <RotateCcw className="w-5 h-5" />
              </div>
              <DialogTitle>Tolak Penghapusan & Pulihkan Dokumen</DialogTitle>
              <DialogDescription className="space-y-2 pt-2 text-sm">
                <p>
                  Permintaan penghapusan dokumen "{rejectTarget?.title}" akan ditolak. Dokumen akan dipulihkan ke status aktif dan dapat diakses kembali oleh pengguna.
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
      </main>
    </div>
  )
}

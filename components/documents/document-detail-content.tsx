"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ArchiveDocument } from "@/lib/document-types"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Download,
  FileText,
  User,
  Calendar,
  Hash,
  Folder,
  ArrowLeft,
  Copy,
  Check,
  Trash2,
  Loader2,
  AlertTriangle,
  Clock,
  ShieldAlert,
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import Link from "next/link"

interface DocumentDetailContentProps {
  document: ArchiveDocument
}

export function DocumentDetailContent({ document: doc }: DocumentDetailContentProps) {
  const [copied, setCopied] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")
  const [successMsg, setSuccessMsg] = useState("")
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [deleteReason, setDeleteReason] = useState("")
  const [reasonError, setReasonError] = useState("")
  const router = useRouter()

  const fileUrl =
    doc.fileUrl ||
    (doc.storagePath ? `/api/files/${encodeURIComponent(doc.storagePath)}` : null)

  const copyNumber = async () => {
    await navigator.clipboard.writeText(doc.documentNumber)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleRequestDelete = async () => {
    if (!deleteReason.trim()) {
      setReasonError("Alasan penghapusan wajib diisi.")
      return
    }

    setDeleting(true)
    setError("")
    setReasonError("")

    try {
      const res = await fetch(`/api/documents/${doc.id}/delete-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: deleteReason.trim() }),
      })
      const data = await res.json()

      if (!res.ok || !data.success) {
        throw new Error(data.error ?? "Gagal mengajukan penghapusan dokumen")
      }

      setSuccessMsg(
        "Permintaan penghapusan dokumen telah diajukan dan sedang menunggu persetujuan admin."
      )
      setIsDeleteModalOpen(false)
      // Refresh page to reflect pending_deletion status
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengajukan penghapusan dokumen")
    } finally {
      setDeleting(false)
    }
  }

  const isPendingDeletion = doc.deletionStatus === "pending_deletion"

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/documents">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Kembali ke Daftar Arsip
          </Link>
        </Button>
        <div className="flex gap-2 items-center">
          <Button variant="outline" size="sm" onClick={copyNumber}>
            {copied ? <Check className="w-4 h-4 mr-1" /> : <Copy className="w-4 h-4 mr-1" />}
            {copied ? "Disalin" : "Salin Nomor"}
          </Button>
          {fileUrl && (
            <Button variant="outline" size="sm" asChild>
              <a href={fileUrl} download>
                <Download className="w-4 h-4 mr-1" />
                Unduh
              </a>
            </Button>
          )}
          {!isPendingDeletion ? (
            <Button
              variant="destructive"
              size="sm"
              disabled={deleting}
              onClick={() => {
                setDeleteReason("")
                setReasonError("")
                setIsDeleteModalOpen(true)
              }}
            >
              {deleting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4 mr-1" />
              )}
              Ajukan Hapus
            </Button>
          ) : (
            <Badge variant="outline" className="text-amber-600 border-amber-300 bg-amber-50 dark:bg-amber-950/20 py-1.5 px-3">
              <Clock className="w-3.5 h-3.5 mr-1" />
              Menunggu Persetujuan Hapus
            </Badge>
          )}
        </div>
      </div>

      {/* Pending Deletion Warning Banner */}
      {isPendingDeletion && (
        <Card className="p-4 border-amber-400/80 bg-amber-500/10 text-amber-800 dark:text-amber-200">
          <div className="flex items-center gap-2 font-medium">
            <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            Dokumen ini sedang menunggu persetujuan penghapusan dari Admin.
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Dokumen disembunyikan dari hasil pencarian dan arsip umum. Berkas fisik tetap aman di penyimpanan hingga admin mengambil keputusan.
          </p>
        </Card>
      )}

      {error && <Card className="p-4 border-destructive text-destructive">{error}</Card>}
      {successMsg && (
        <Card className="p-4 border-emerald-500 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/20">
          {successMsg}
        </Card>
      )}

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 overflow-hidden rounded-md border border-border shadow-2xs">
          <div className="p-3.5 border-b font-medium text-sm flex items-center gap-2">
            <FileText className="w-4 h-4 text-primary" />
            Pratinjau Dokumen
          </div>
          <div className="bg-muted/30 min-h-[500px] flex items-center justify-center">
            {fileUrl ? (
              doc.fileType === "PDF" ? (
                <iframe
                  title={`Preview ${doc.title}`}
                  src={fileUrl}
                  className="w-full h-[600px] border-0"
                />
              ) : (
                <img
                  src={fileUrl}
                  alt={doc.title}
                  className="max-w-full max-h-[600px] object-contain"
                />
              )
            ) : (
              <div className="text-center text-muted-foreground">
                <FileText className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p className="text-xs">Berkas digital belum tersedia</p>
              </div>
            )}
          </div>
        </Card>

        <Card className="p-4 rounded-md border border-border shadow-2xs space-y-4">
          <div>
            <p className="text-xs text-muted-foreground">Status</p>
            <div className="flex gap-2 mt-1">
              <Badge className="bg-emerald-600">
                {doc.status === "archived" ? "Terarsip" : doc.status}
              </Badge>
              {isPendingDeletion && (
                <Badge variant="outline" className="text-amber-600 border-amber-300">
                  Pending Deletion
                </Badge>
              )}
            </div>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Kategori</p>
            <p className="font-medium flex gap-2 items-center mt-1">
              <Folder className="w-4 h-4 text-primary" />
              {doc.category}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Nomor Dokumen</p>
            <p className="font-medium flex gap-2 items-center mt-1 font-mono text-sm">
              <Hash className="w-4 h-4 text-primary" />
              {doc.documentNumber || "-"}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Tahun</p>
            <p className="font-medium flex gap-2 items-center mt-1">
              <Calendar className="w-4 h-4 text-primary" />
              {doc.year}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Diunggah Oleh</p>
            <p className="font-medium flex gap-2 items-center mt-1">
              <User className="w-4 h-4 text-primary" />
              {doc.uploadedBy || "-"}
            </p>
          </div>
          {doc.description && (
            <div>
              <p className="text-xs text-muted-foreground">Deskripsi</p>
              <p className="text-sm mt-1 text-muted-foreground">{doc.description}</p>
            </div>
          )}
          {doc.tags && doc.tags.length > 0 && (
            <div>
              <p className="text-xs text-muted-foreground mb-1">Tags</p>
              <div className="flex flex-wrap gap-1">
                {doc.tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="text-[10px]">
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Delete Request Dialog */}
      <Dialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="w-10 h-10 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mb-2">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <DialogTitle>Ajukan Penghapusan Dokumen</DialogTitle>
            <DialogDescription asChild className="text-sm text-foreground space-y-1">
              <div>
                <p>
                  Anda akan mengajukan penghapusan untuk dokumen:
                </p>
                <p className="font-semibold text-primary">"{doc.title}"</p>
                <p className="text-xs text-muted-foreground">
                  Dokumen akan disembunyikan dari arsip aktif dan diajukan kepada administrator untuk persetujuan pemusnahan permanen.
                </p>
              </div>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-2">
            <label className="text-xs font-semibold text-foreground">
              Alasan Penghapusan <span className="text-destructive">*</span>
            </label>
            <Textarea
              placeholder="Jelaskan alasan mengapa dokumen ini perlu dihapus..."
              value={deleteReason}
              onChange={(e) => {
                setDeleteReason(e.target.value)
                if (e.target.value.trim()) setReasonError("")
              }}
              rows={3}
              className={`text-xs ${reasonError ? "border-destructive focus-visible:ring-destructive" : ""}`}
            />
            {reasonError && (
              <p className="text-xs text-destructive">{reasonError}</p>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setIsDeleteModalOpen(false)}
              disabled={deleting}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={handleRequestDelete}
              disabled={deleting}
            >
              {deleting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Mengajukan...
                </>
              ) : (
                "Kirim Pengajuan Hapus"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

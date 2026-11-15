"use client"

import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { AlertTriangle, Loader2 } from "lucide-react"

interface DeleteDocumentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  documentTitle: string
  documentId: string
  isAdmin?: boolean
  isOwner?: boolean
  onSuccess?: () => void
}

export function DeleteDocumentDialog({
  open,
  onOpenChange,
  documentTitle,
  documentId,
  isAdmin = false,
  isOwner = false,
  onSuccess,
}: DeleteDocumentDialogProps) {
  const [reason, setReason] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const handleDelete = async () => {
    if (!reason.trim()) {
      setError("Alasan penghapusan wajib diisi.")
      return
    }

    setLoading(true)
    setError("")

    try {
      let endpoint = ""
      let method = ""
      let body: string | undefined = undefined

      if (isAdmin) {
        // Admin can choose: permanent delete or request deletion
        // For consistency, admins should also create deletion requests
        endpoint = `/api/documents/${documentId}/delete-request`
        method = "POST"
        body = JSON.stringify({ reason: reason.trim() })
      } else {
        // Regular users must request deletion
        endpoint = `/api/documents/${documentId}/delete-request`
        method = "POST"
        body = JSON.stringify({ reason: reason.trim() })
      }

      const res = await fetch(endpoint, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body,
      })

      const data = await res.json()

      if (res.ok && data.success) {
        onOpenChange(false)
        setReason("")
        setError("")
        
        // Show success message
        if (typeof window !== "undefined") {
          alert(data.message || "Permintaan penghapusan dokumen berhasil diajukan dan menunggu persetujuan admin.")
        }
        
        // Call success callback to refresh the list
        if (onSuccess) {
          onSuccess()
        }
      } else {
        setError(data.error || "Gagal memproses penghapusan dokumen")
      }
    } catch (err) {
      setError("Terjadi kesalahan saat memproses penghapusan dokumen")
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = () => {
    setReason("")
    setError("")
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2 mb-2">
            <div className="w-10 h-10 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <DialogTitle className="text-base">Ajukan Penghapusan Dokumen</DialogTitle>
          </div>
          <DialogDescription className="text-sm">
            {isAdmin 
              ? "Anda akan mengajukan permintaan penghapusan untuk dokumen ini. Dokumen akan dipindahkan ke tempat sampah dan memerlukan persetujuan sebelum dihapus permanen."
              : "Dokumen akan dipindahkan ke tempat sampah dan memerlukan persetujuan admin sebelum dihapus permanen."
            }
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <div className="p-3 rounded-lg bg-muted/50 border border-border/60">
            <p className="text-xs font-semibold text-muted-foreground mb-1">Dokumen:</p>
            <p className="text-sm font-medium text-foreground line-clamp-2">{documentTitle}</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="reason" className="text-sm font-medium">
              Alasan Penghapusan <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="reason"
              placeholder="Contoh: Dokumen duplikat, kesalahan input, atau tidak diperlukan lagi..."
              value={reason}
              onChange={(e) => {
                setReason(e.target.value)
                setError("")
              }}
              rows={4}
              className="text-sm resize-none"
              disabled={loading}
            />
            <p className="text-xs text-muted-foreground">
              Jelaskan mengapa dokumen ini perlu dihapus. Alasan akan ditinjau oleh admin.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
              <p className="text-xs text-destructive">{error}</p>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={handleCancel}
            disabled={loading}
            className="text-sm"
          >
            Batal
          </Button>
          <Button
            variant="default"
            onClick={handleDelete}
            disabled={loading || !reason.trim()}
            className="bg-amber-600 hover:bg-amber-700 text-white text-sm gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Memproses...
              </>
            ) : (
              "Ajukan Penghapusan"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

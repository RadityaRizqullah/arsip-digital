"use client"

import { useState } from "react"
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
import { MOCK_TRASH_DOCUMENTS, type TrashDocument } from "@/lib/mock-data"
import { useToast } from "@/hooks/use-toast"
import Link from "next/link"

export default function AdminTrashPage() {
  const { toast } = useToast()
  const [trashDocs, setTrashDocs] = useState<TrashDocument[]>(MOCK_TRASH_DOCUMENTS)
  const [searchQuery, setSearchQuery] = useState("")

  // Modals state
  const [restoreTarget, setRestoreTarget] = useState<TrashDocument | null>(null)
  const [permanentTarget, setPermanentTarget] = useState<TrashDocument | null>(null)
  const [isEmptyTrashOpen, setIsEmptyTrashOpen] = useState(false)

  // Handle Restore
  const handleConfirmRestore = () => {
    if (!restoreTarget) return

    setTrashDocs((prev) => prev.filter((d) => d.id !== restoreTarget.id))
    toast({
      title: "Dokumen Berhasil Dipulihkan",
      description: `Arsip "${restoreTarget.title}" (${restoreTarget.documentNumber}) telah dikembalikan ke daftar arsip aktif.`,
    })
    setRestoreTarget(null)
  }

  // Handle Permanent Delete
  const handleConfirmPermanentDelete = () => {
    if (!permanentTarget) return

    setTrashDocs((prev) => prev.filter((d) => d.id !== permanentTarget.id))
    toast({
      variant: "destructive",
      title: "Dokumen Dihapus Permanen",
      description: `Berkas "${permanentTarget.title}" dan rekaman fisik digital telah dimusnahkan secara permanen dari server.`,
    })
    setPermanentTarget(null)
  }

  // Handle Empty Trash
  const handleConfirmEmptyTrash = () => {
    const count = trashDocs.length
    setTrashDocs([])
    setIsEmptyTrashOpen(false)
    toast({
      variant: "destructive",
      title: "Tempat Sampah Dikosongkan",
      description: `Sebanyak ${count} berkas arsip telah dimusnahkan secara permanen.`,
    })
  }

  const filteredTrash = trashDocs.filter((d) =>
    d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.documentNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.reason.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.deletedBy.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <AdminSidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <AdminHeader
          title="Tempat Sampah (Trash)"
          description="Daftar berkas arsip yang telah di-soft delete. Dokumen dapat dipulihkan kembali atau dimusnahkan secara permanen."
          badgeText="Trash & Restore"
          actions={
            trashDocs.length > 0 && (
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

        {/* Informative Alert Banner */}
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 mb-5 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-0.5">
            <p className="font-bold text-amber-900 dark:text-amber-200">
              Perhatian Kebijakan Retensi Berkas Terhapus
            </p>
            <p className="text-muted-foreground leading-relaxed">
              Dokumen dalam tempat sampah akan otomatis diarsipkan dalam masa karantina 30 hari sebelum dapat dimusnahkan permanen sesuai prosedur kearsipan digital Pemda.
            </p>
          </div>
        </div>

        {/* Search Bar */}
        <Card className="border border-border/80 shadow-xs bg-card mb-5">
          <CardContent className="p-3 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari dokumen terhapus, nomor surat, atau alasan..."
                className="pl-9 pr-4 h-9 bg-background border-border rounded-xl text-xs sm:text-sm"
              />
            </div>

            <div className="text-xs text-muted-foreground">
              Total Berkas di Trash: <strong className="text-foreground font-bold">{trashDocs.length}</strong>
            </div>
          </CardContent>
        </Card>

        {/* Trash Documents List / Table */}
        <Card className="border border-border/80 shadow-xs bg-card">
          <CardContent className="p-0">
            {filteredTrash.length === 0 ? (
              <div className="text-center py-16 px-4">
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-3 text-muted-foreground">
                  <Trash2 className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-foreground">Tempat Sampah Kosong</h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                  Tidak ada dokumen arsip yang sedang berada di tempat sampah saat ini.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted/60 text-muted-foreground border-b border-border">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Nama Dokumen & No. Surat</th>
                      <th className="px-3 py-3 font-semibold">Kategori</th>
                      <th className="px-3 py-3 font-semibold">Waktu Dihapus</th>
                      <th className="px-3 py-3 font-semibold">Dihapus Oleh</th>
                      <th className="px-3 py-3 font-semibold">Alasan Penghapusan</th>
                      <th className="px-4 py-3 font-semibold text-right">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {filteredTrash.map((doc) => (
                      <tr key={doc.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-foreground max-w-xs truncate" title={doc.title}>
                            {doc.title}
                          </div>
                          <div className="text-[11px] font-mono text-muted-foreground mt-0.5">
                            {doc.documentNumber} ({doc.fileSize})
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <Badge variant="outline" className="text-[10px] bg-secondary text-foreground">
                            {doc.category}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-muted-foreground font-mono text-[11px]">
                          {doc.deletedAt}
                        </td>
                        <td className="px-3 py-3 text-foreground font-medium">
                          {doc.deletedBy}
                        </td>
                        <td className="px-3 py-3">
                          <p className="text-[11px] text-muted-foreground line-clamp-1 max-w-xs italic" title={doc.reason}>
                            &quot;{doc.reason}&quot;
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 text-[11px] border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 rounded-lg gap-1"
                              onClick={() => setRestoreTarget(doc)}
                            >
                              <RotateCcw className="w-3 h-3" />
                              Pulihkan
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 text-[11px] text-destructive hover:bg-destructive/10 rounded-lg gap-1"
                              onClick={() => setPermanentTarget(doc)}
                            >
                              <Trash2 className="w-3 h-3" />
                              Hapus Permanen
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Modal 1: Restore Confirmation */}
        <Dialog open={!!restoreTarget} onOpenChange={(open) => !open && setRestoreTarget(null)}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                <RotateCcw className="w-5 h-5" />
                Pulihkan Dokumen Arsip?
              </DialogTitle>
              <DialogDescription className="text-xs">
                Dokumen akan dikembalikan ke daftar arsip aktif dan dapat diakses kembali oleh seluruh staf pelayanan.
              </DialogDescription>
            </DialogHeader>

            {restoreTarget && (
              <div className="space-y-3 pt-2 text-xs">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-foreground">
                  <p className="font-bold text-xs">{restoreTarget.title}</p>
                  <p className="text-[11px] font-mono text-muted-foreground mt-0.5">
                    {restoreTarget.documentNumber}
                  </p>
                </div>

                <DialogFooter className="pt-2 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRestoreTarget(null)}
                    className="rounded-xl text-xs"
                  >
                    Batal
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleConfirmRestore}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Ya, Pulihkan Sekarang
                  </Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Modal 2: Permanent Delete Confirmation */}
        <Dialog open={!!permanentTarget} onOpenChange={(open) => !open && setPermanentTarget(null)}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-destructive flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                Hapus Permanen Dokumen Ini?
              </DialogTitle>
              <DialogDescription className="text-xs">
                Tindakan ini bersifat permanen dan tidak dapat dibatalkan. Berkas digital dan riwayat OCR akan dihapus sepenuhnya dari server.
              </DialogDescription>
            </DialogHeader>

            {permanentTarget && (
              <div className="space-y-3 pt-2 text-xs">
                <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-foreground">
                  <p className="font-bold text-xs">{permanentTarget.title}</p>
                  <p className="text-[11px] font-mono text-muted-foreground mt-0.5">
                    {permanentTarget.documentNumber}
                  </p>
                </div>

                <DialogFooter className="pt-2 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPermanentTarget(null)}
                    className="rounded-xl text-xs"
                  >
                    Batal
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleConfirmPermanentDelete}
                    className="rounded-xl text-xs gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Ya, Hapus Permanen
                  </Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Modal 3: Empty Trash Confirmation */}
        <Dialog open={isEmptyTrashOpen} onOpenChange={setIsEmptyTrashOpen}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-destructive flex items-center gap-2">
                <Flame className="w-5 h-5" />
                Kosongkan Seluruh Tempat Sampah?
              </DialogTitle>
              <DialogDescription className="text-xs">
                Anda akan menghapus secara permanen seluruh ({trashDocs.length}) berkas yang ada di tempat sampah. Seluruh data tidak dapat dipulihkan kembali.
              </DialogDescription>
            </DialogHeader>

            <DialogFooter className="pt-3 gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEmptyTrashOpen(false)}
                className="rounded-xl text-xs"
              >
                Batal
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={handleConfirmEmptyTrash}
                className="rounded-xl text-xs gap-1.5"
              >
                <Flame className="w-3.5 h-3.5" />
                Hapus Semua Sekarang
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  )
}

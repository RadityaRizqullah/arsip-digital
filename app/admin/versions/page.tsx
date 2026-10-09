"use client"

import { useState } from "react"
import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { AdminHeader } from "@/components/admin/admin-header"
import {
  History,
  GitBranch,
  RotateCcw,
  CheckCircle2,
  FileText,
  Clock,
  User,
  Search,
  ArrowRight,
  Eye,
  Download,
  Diff,
  Layers,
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
import { MOCK_GLOBAL_VERSIONS, type DocumentVersionDetail } from "@/lib/mock-data"
import { useToast } from "@/hooks/use-toast"

export default function AdminVersionsPage() {
  const { toast } = useToast()
  const [versions, setVersions] = useState<DocumentVersionDetail[]>(MOCK_GLOBAL_VERSIONS)
  const [searchQuery, setSearchQuery] = useState("")

  // Modal States
  const [selectedVersion, setSelectedVersion] = useState<DocumentVersionDetail | null>(null)
  const [restoreConfirmVersion, setRestoreConfirmVersion] = useState<DocumentVersionDetail | null>(null)

  // Handle Restore Version
  const handleConfirmRestore = () => {
    if (!restoreConfirmVersion) return

    setVersions((prev) =>
      prev.map((v) => ({
        ...v,
        isCurrent: v.id === restoreConfirmVersion.id ? true : v.docId === restoreConfirmVersion.docId ? false : v.isCurrent,
      }))
    )

    toast({
      title: "Versi Dokumen Berhasil Dipulihkan",
      description: `Dokumen "${restoreConfirmVersion.docTitle}" telah dikembalikan ke kondisi ${restoreConfirmVersion.version}.`,
    })

    setRestoreConfirmVersion(null)
    setSelectedVersion(null)
  }

  const filteredVersions = versions.filter((v) =>
    v.docTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
    v.docNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    v.author.toLowerCase().includes(searchQuery.toLowerCase()) ||
    v.changesDescription.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <AdminSidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <AdminHeader
          title="Riwayat Versi Dokumen (Version History)"
          description="Pelacakan linimasa revisi dokumen, catatan perbaikan berkas kearsipan, perbandingan perubahan (diff), dan pemulihan versi lampau."
          badgeText="Version Control"
        />

        {/* Search Bar */}
        <Card className="border border-border/80 shadow-xs bg-card mb-5">
          <CardContent className="p-3 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari berdasarkan judul berkas, nomor surat, atau nama pegawai..."
                className="pl-9 pr-4 h-9 bg-background border-border rounded-xl text-xs sm:text-sm"
              />
            </div>

            <div className="text-xs text-muted-foreground">
              Total Riwayat Tercatat: <strong className="text-foreground">{versions.length} Revisi</strong>
            </div>
          </CardContent>
        </Card>

        {/* Versions Timeline List */}
        <div className="space-y-3">
          {filteredVersions.map((item) => (
            <Card
              key={item.id}
              className={`border transition-all hover:shadow-xs bg-card ${
                item.isCurrent ? "border-primary/40 bg-primary/2" : "border-border/80"
              }`}
            >
              <CardContent className="p-3.5 sm:p-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge
                        variant={item.isCurrent ? "default" : "outline"}
                        className={`font-mono text-xs ${
                          item.isCurrent
                            ? "bg-primary text-primary-foreground"
                            : "bg-secondary text-foreground"
                        }`}
                      >
                        {item.version}
                      </Badge>

                      {item.isCurrent && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3" />
                          Versi Aktif Saat Ini
                        </span>
                      )}

                      <span className="text-xs text-muted-foreground font-mono">
                        {item.docNumber}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-foreground">
                      {item.docTitle}
                    </h3>

                    <p className="text-xs text-foreground bg-muted/30 p-2.5 rounded-xl border border-border/60">
                      <strong>Catatan Perubahan:</strong> {item.changesDescription}
                    </p>

                    {/* Diff fields preview if available */}
                    {item.diffFields && item.diffFields.length > 0 && (
                      <div className="pt-1 space-y-1">
                        <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                          Rincian Kolom yang Diubah:
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          {item.diffFields.map((diff, dIdx) => (
                            <div key={dIdx} className="p-2 rounded-lg bg-background border border-border text-[11px] space-y-0.5">
                              <span className="font-semibold text-foreground">{diff.field}</span>
                              <div className="text-muted-foreground flex items-center gap-1.5">
                                <span className="line-through text-destructive">{diff.oldValue}</span>
                                <ArrowRight className="w-3 h-3 text-primary shrink-0" />
                                <span className="text-emerald-600 font-semibold">{diff.newValue}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-3 pt-1 text-[11px] text-muted-foreground flex-wrap">
                      <span className="flex items-center gap-1 font-medium text-foreground">
                        <User className="w-3 h-3 text-primary" />
                        {item.author} ({item.authorRole})
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-muted-foreground" />
                        {item.createdAt}
                      </span>
                      <span>•</span>
                      <span>Ukuran: {item.fileSize}</span>
                    </div>
                  </div>

                  {/* Actions Column */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/60">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedVersion(item)}
                      className="text-xs rounded-xl h-8 gap-1.5 border-border bg-card"
                    >
                      <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                      Detail Versi
                    </Button>

                    {!item.isCurrent && (
                      <Button
                        size="sm"
                        onClick={() => setRestoreConfirmVersion(item)}
                        className="text-xs rounded-xl h-8 bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-xs"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Pulihkan ke Versi Ini
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Modal: View Details */}
        <Dialog open={!!selectedVersion} onOpenChange={(open) => !open && setSelectedVersion(null)}>
          <DialogContent className="sm:max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <History className="w-4 h-4 text-primary" />
                Detail Log Revisi Versi Dokumen
              </DialogTitle>
              <DialogDescription className="text-xs">
                Informasi detail pembaruan berkas pada sistem kearsipan kelurahan.
              </DialogDescription>
            </DialogHeader>

            {selectedVersion && (
              <div className="space-y-3 pt-2 text-xs">
                <div className="p-3 bg-muted/40 rounded-xl space-y-1.5 border border-border">
                  <div className="flex items-center justify-between">
                    <Badge className="font-mono text-xs">{selectedVersion.version}</Badge>
                    <span className="text-[11px] text-muted-foreground font-mono">{selectedVersion.createdAt}</span>
                  </div>
                  <p className="font-bold text-foreground text-xs">{selectedVersion.docTitle}</p>
                  <p className="font-mono text-muted-foreground text-[11px]">{selectedVersion.docNumber}</p>
                </div>

                <div className="p-3 bg-muted/20 rounded-xl border border-border space-y-1">
                  <span className="text-[10px] font-semibold text-muted-foreground uppercase">Pegawai yang Mengubah:</span>
                  <p className="font-bold text-foreground">{selectedVersion.author}</p>
                  <p className="text-muted-foreground text-[11px]">{selectedVersion.authorRole}</p>
                </div>

                <div className="p-3 bg-muted/20 rounded-xl border border-border space-y-1">
                  <span className="text-[10px] font-semibold text-muted-foreground uppercase">Deskripsi Perubahan:</span>
                  <p className="text-foreground leading-relaxed">{selectedVersion.changesDescription}</p>
                </div>

                <DialogFooter className="pt-2 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedVersion(null)}
                    className="rounded-xl text-xs"
                  >
                    Tutup
                  </Button>
                  {!selectedVersion.isCurrent && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setRestoreConfirmVersion(selectedVersion)
                      }}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Pulihkan Versi Ini
                    </Button>
                  )}
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Modal: Confirm Restore */}
        <Dialog open={!!restoreConfirmVersion} onOpenChange={(open) => !open && setRestoreConfirmVersion(null)}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                <RotateCcw className="w-5 h-5" />
                Konfirmasi Pemulihan Versi
              </DialogTitle>
              <DialogDescription className="text-xs">
                Dokumen akan dikembalikan ke kondisi rilis versi {restoreConfirmVersion?.version}. Versi saat ini akan diarsipkan ke dalam log riwayat.
              </DialogDescription>
            </DialogHeader>

            {restoreConfirmVersion && (
              <div className="space-y-3 pt-2 text-xs">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-foreground">
                  <p className="font-bold text-xs">{restoreConfirmVersion.docTitle}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Versi Tujuan: <strong>{restoreConfirmVersion.version}</strong> ({restoreConfirmVersion.createdAt})
                  </p>
                </div>

                <DialogFooter className="pt-2 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRestoreConfirmVersion(null)}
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
                    Ya, Pulihkan Versi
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

"use client"

import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { AdminHeader } from "@/components/admin/admin-header"
import {
  FileText,
  Users,
  FolderTree,
  Trash2,
  UploadCloud,
  CheckCircle2,
  Clock,
  HardDrive,
  ArrowUpRight,
  TrendingUp,
  ShieldCheck,
  Plus,
  Eye,
  Edit,
  Download,
  AlertTriangle,
  Search,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { MOCK_DOCUMENTS, MOCK_ADMIN_USERS, MOCK_ADMIN_CATEGORIES, MOCK_AUDIT_LOG_ITEMS, MOCK_TRASH_DOCUMENTS } from "@/lib/mock-data"
import Link from "next/link"
import { useState } from "react"
import { useToast } from "@/hooks/use-toast"

export default function AdminDashboardPage() {
  const { toast } = useToast()
  const [downloadingId, setDownloadingId] = useState<string | null>(null)

  const handleQuickDownload = (docTitle: string, id: string) => {
    setDownloadingId(id)
    setTimeout(() => {
      setDownloadingId(null)
      toast({
        title: "Dokumen Berhasil Diunduh",
        description: `Berkas "${docTitle}" telah disimpan ke komputer Anda.`,
      })
    }, 600)
  }

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <AdminSidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <AdminHeader
          title="Admin Dashboard E-Arsip"
          description="Pusat kendali kearsipan, manajemen pengguna, statistik persuratan, dan pemantauan sistem Kelurahan Sukajadi."
          badgeText="Super Admin"
          actions={
            <div className="flex items-center gap-2">
              <Button
                asChild
                className="h-9 text-xs sm:text-sm bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm rounded-xl gap-1.5"
              >
                <Link href="/admin/upload">
                  <UploadCloud className="w-4 h-4" />
                  + Tambah Arsip
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-9 text-xs sm:text-sm border-border bg-card rounded-xl gap-1.5"
              >
                <Link href="/admin/users">
                  <Users className="w-4 h-4 text-primary" />
                  Kelola Pegawai
                </Link>
              </Button>
            </div>
          }
        />

        {/* 1. Quick Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-6">
          <Card className="border border-border/80 shadow-xs bg-card hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Total Arsip Terdaftar
              </span>
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                <FileText className="w-4 h-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">1.420</div>
              <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground">
                <span className="text-emerald-600 font-semibold flex items-center">
                  <TrendingUp className="w-3 h-3 mr-0.5" /> +12%
                </span>
                <span>dibanding bulan lalu</span>
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border/80 shadow-xs bg-card hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Pegawai & Pengguna
              </span>
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {MOCK_ADMIN_USERS.filter((u) => u.status === "active").length} Pegawai
              </div>
              <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground">
                <span className="text-blue-600 font-medium">6 Online Hari Ini</span>
                <span>• 1 Nonaktif</span>
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border/80 shadow-xs bg-card hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Kategori Berkas
              </span>
              <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-600 flex items-center justify-center">
                <FolderTree className="w-4 h-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {MOCK_ADMIN_CATEGORIES.length} Kategori
              </div>
              <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground">
                <span className="text-indigo-600 font-medium">Surat Masuk & Keluar</span>
                <span>aktif</span>
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border/80 shadow-xs bg-card hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Tempat Sampah (Trash)
              </span>
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <Trash2 className="w-4 h-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {MOCK_TRASH_DOCUMENTS.length} Berkas
              </div>
              <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground">
                <Link href="/admin/trash" className="text-amber-600 hover:underline font-medium">
                  Tinjau & Pulihkan Berkas &rarr;
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 2. Middle Row: Storage & Quick Access Banner + Categories Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
          {/* Server Storage Health */}
          <Card className="border border-border/80 shadow-xs bg-card lg:col-span-1 flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-primary" />
                  Kapasitas Penyimpanan
                </CardTitle>
                <Badge variant="outline" className="text-[10px] text-emerald-600 bg-emerald-500/10 border-emerald-500/20">
                  Normal
                </Badge>
              </div>
              <CardDescription className="text-xs">
                Server Penyimpanan Lokal Kearsipan Digital
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-medium mb-1.5">
                  <span className="text-muted-foreground">Terpakai: 87.4 GB</span>
                  <span className="text-foreground font-bold">68% dari 128 GB</span>
                </div>
                <Progress value={68} className="h-2 bg-secondary" />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60 text-xs">
                <div className="bg-muted/40 p-2 rounded-lg">
                  <span className="text-muted-foreground text-[11px] block">Akurasi AI OCR</span>
                  <span className="font-bold text-foreground">98.6% Rata-rata</span>
                </div>
                <div className="bg-muted/40 p-2 rounded-lg">
                  <span className="text-muted-foreground text-[11px] block">Backup Terakhir</span>
                  <span className="font-bold text-foreground">Hari ini, 03:00 WIB</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <Link
                  href="/admin/audit-log"
                  className="text-xs font-medium text-primary hover:underline flex items-center gap-1"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Periksa Keamanan & Log
                </Link>
                <Link
                  href="/admin/versions"
                  className="text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  Riwayat Versi &rarr;
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions & Category Highlights */}
          <Card className="border border-border/80 shadow-xs bg-card lg:col-span-2">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold text-foreground">
                  Aksi Cepat Administrator
                </CardTitle>
                <CardDescription className="text-xs">
                  Akses langsung ke modul konfigurasi dan pemeliharaan arsip
                </CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm" className="text-xs text-primary">
                <Link href="/admin/categories">Kelola Kategori &rarr;</Link>
              </Button>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <Link
                  href="/admin/upload"
                  className="p-3 rounded-xl border border-border bg-muted/20 hover:bg-primary/5 hover:border-primary/40 transition-all text-left group"
                >
                  <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
                    <UploadCloud className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
                    Unggah Dokumen
                  </h4>
                  <p className="text-[11px] text-muted-foreground mt-0.5">Input berkas & metadata</p>
                </Link>

                <Link
                  href="/admin/categories"
                  className="p-3 rounded-xl border border-border bg-muted/20 hover:bg-indigo-500/5 hover:border-indigo-500/40 transition-all text-left group"
                >
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-600 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
                    <FolderTree className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-semibold text-foreground group-hover:text-indigo-600 transition-colors">
                    Kategori Arsip
                  </h4>
                  <p className="text-[11px] text-muted-foreground mt-0.5">CRUD jenis persuratan</p>
                </Link>

                <Link
                  href="/admin/users"
                  className="p-3 rounded-xl border border-border bg-muted/20 hover:bg-blue-500/5 hover:border-blue-500/40 transition-all text-left group"
                >
                  <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
                    <Users className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-semibold text-foreground group-hover:text-blue-600 transition-colors">
                    Akun Pegawai
                  </h4>
                  <p className="text-[11px] text-muted-foreground mt-0.5">Atur hak & role akses</p>
                </Link>

                <Link
                  href="/admin/trash"
                  className="p-3 rounded-xl border border-border bg-muted/20 hover:bg-destructive/5 hover:border-destructive/40 transition-all text-left group"
                >
                  <div className="w-8 h-8 rounded-lg bg-destructive/10 text-destructive flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
                    <Trash2 className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-semibold text-foreground group-hover:text-destructive transition-colors">
                    Tempat Sampah
                  </h4>
                  <p className="text-[11px] text-muted-foreground mt-0.5">Pulihkan atau hapus</p>
                </Link>
              </div>

              {/* Category Pill Summary */}
              <div className="mt-4 pt-3 border-t border-border/60">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-2">
                  Distribusi Klasifikasi Berkas:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {MOCK_ADMIN_CATEGORIES.slice(0, 6).map((cat) => (
                    <span
                      key={cat.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-secondary text-foreground text-xs border border-border/60 font-medium"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>
                      <span>{cat.name}</span>
                      <span className="text-[10px] text-muted-foreground font-bold">({cat.totalDocuments})</span>
                    </span>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 3. Bottom Row: Recent Documents Table + System Activity Log */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Recent Documents in System */}
          <Card className="border border-border/80 shadow-xs bg-card lg:col-span-2">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold text-foreground">
                  Dokumen Terbaru Kelurahan
                </CardTitle>
                <CardDescription className="text-xs">
                  Arsip yang baru ditambahkan ke pangkalan data
                </CardDescription>
              </div>
              <Button asChild variant="outline" size="sm" className="text-xs border-border">
                <Link href="/admin/documents">Lihat Semua Dokumen &rarr;</Link>
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted/50 text-muted-foreground border-y border-border">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Nama Dokumen & No. Surat</th>
                      <th className="px-3 py-2.5 font-semibold">Kategori</th>
                      <th className="px-3 py-2.5 font-semibold">Pemohon</th>
                      <th className="px-3 py-2.5 font-semibold">Status</th>
                      <th className="px-4 py-2.5 font-semibold text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {MOCK_DOCUMENTS.slice(0, 5).map((doc) => (
                      <tr key={doc.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-foreground max-w-xs truncate" title={doc.title}>
                            {doc.title}
                          </div>
                          <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                            {doc.documentNumber}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <span className="inline-block px-2 py-0.5 rounded bg-secondary text-foreground text-[11px] font-medium truncate max-w-[140px]">
                            {doc.category}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <div className="text-foreground font-medium truncate max-w-[120px]">{doc.applicantName}</div>
                          <div className="text-[10px] text-muted-foreground">{doc.rtRw}</div>
                        </td>
                        <td className="px-3 py-3">
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                            <CheckCircle2 className="w-3 h-3" />
                            Tersimpan
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="w-7 h-7 hover:bg-secondary rounded-lg"
                              title="Unduh Berkas"
                              disabled={downloadingId === doc.id}
                              onClick={() => handleQuickDownload(doc.title, doc.id)}
                            >
                              <Download className="w-3.5 h-3.5 text-muted-foreground" />
                            </Button>
                            <Button
                              asChild
                              variant="ghost"
                              size="icon"
                              className="w-7 h-7 hover:bg-secondary rounded-lg"
                              title="Kelola Dokumen"
                            >
                              <Link href="/admin/documents">
                                <Edit className="w-3.5 h-3.5 text-primary" />
                              </Link>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* System Activity Feed */}
          <Card className="border border-border/80 shadow-xs bg-card lg:col-span-1">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold text-foreground flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-primary" />
                  Aktivitas Sistem
                </CardTitle>
                <CardDescription className="text-xs">
                  Catatan audit terkini oleh pegawai
                </CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm" className="text-xs text-primary p-0 h-auto">
                <Link href="/admin/audit-log">Semua Log</Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-3 pt-1">
              {MOCK_AUDIT_LOG_ITEMS.slice(0, 5).map((log) => (
                <div
                  key={log.id}
                  className="flex items-start gap-2.5 pb-2.5 border-b border-border/60 last:border-0 last:pb-0"
                >
                  <div className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1.5" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-foreground truncate">
                        {log.actionName}
                      </span>
                      <span className="text-[10px] text-muted-foreground shrink-0 font-mono">
                        {log.timestamp.split(",")[1]?.trim() || log.timestamp}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                      {log.targetResource}
                    </p>
                    <div className="flex items-center gap-1 mt-1">
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-muted font-medium text-foreground">
                        {log.user.split(",")[0]}
                      </span>
                      <span className="text-[10px] text-muted-foreground font-mono">
                        ({log.ipAddress})
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}

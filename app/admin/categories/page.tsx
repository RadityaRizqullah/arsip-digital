"use client"

import { useState } from "react"
import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { AdminHeader } from "@/components/admin/admin-header"
import {
  FolderTree,
  Plus,
  Edit,
  Trash2,
  Search,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Clock,
  Shield,
  Layers,
  Save,
  Lock,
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
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { MOCK_ADMIN_CATEGORIES, type CategoryDetail } from "@/lib/mock-data"
import { useToast } from "@/hooks/use-toast"

export default function AdminCategoriesPage() {
  const { toast } = useToast()
  const [categories, setCategories] = useState<CategoryDetail[]>(MOCK_ADMIN_CATEGORIES)
  const [searchQuery, setSearchQuery] = useState("")

  // Modals state
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [editingCat, setEditingCat] = useState<CategoryDetail | null>(null)
  const [deleteTargetCat, setDeleteTargetCat] = useState<CategoryDetail | null>(null)

  // Form State
  const [formData, setFormData] = useState({
    code: "",
    name: "",
    description: "",
    retentionPeriod: "5 Tahun",
    classificationType: "Terbuka" as "Terbuka" | "Terbatas" | "Rahasia",
    status: "active" as "active" | "inactive",
  })

  const handleOpenAdd = () => {
    setFormData({
      code: "",
      name: "",
      description: "",
      retentionPeriod: "5 Tahun",
      classificationType: "Terbuka",
      status: "active",
    })
    setIsAddOpen(true)
  }

  const handleOpenEdit = (cat: CategoryDetail) => {
    setEditingCat(cat)
    setFormData({
      code: cat.code,
      name: cat.name,
      description: cat.description,
      retentionPeriod: cat.retentionPeriod,
      classificationType: cat.classificationType,
      status: cat.status,
    })
  }

  const handleSaveAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name || !formData.code) {
      toast({
        variant: "destructive",
        title: "Lengkapi Data",
        description: "Kode dan Nama Kategori wajib diisi.",
      })
      return
    }

    const newCategory: CategoryDetail = {
      id: `CAT-${Date.now().toString().slice(-3)}`,
      code: formData.code.toUpperCase(),
      name: formData.name,
      description: formData.description,
      retentionPeriod: formData.retentionPeriod,
      classificationType: formData.classificationType,
      totalDocuments: 0,
      status: formData.status,
      color: "emerald",
      iconName: "Folder",
    }

    setCategories((prev) => [newCategory, ...prev])
    setIsAddOpen(false)
    toast({
      title: "Kategori Berhasil Ditambahkan",
      description: `Kategori "${formData.name}" (${formData.code.toUpperCase()}) siap digunakan dalam persuratan.`,
    })
  }

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingCat) return

    setCategories((prev) =>
      prev.map((c) =>
        c.id === editingCat.id
          ? {
              ...c,
              code: formData.code.toUpperCase(),
              name: formData.name,
              description: formData.description,
              retentionPeriod: formData.retentionPeriod,
              classificationType: formData.classificationType,
              status: formData.status,
            }
          : c
      )
    )

    setEditingCat(null)
    toast({
      title: "Kategori Berhasil Diperbarui",
      description: `Informasi kategori "${formData.name}" telah disimpan.`,
    })
  }

  const handleToggleStatus = (id: string) => {
    setCategories((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              status: c.status === "active" ? "inactive" : "active",
            }
          : c
      )
    )
    toast({
      title: "Status Kategori Diperbarui",
      description: "Status keaktifan jenis arsip telah diubah.",
    })
  }

  const handleDeleteCategory = () => {
    if (!deleteTargetCat) return

    if (deleteTargetCat.totalDocuments > 0) {
      toast({
        variant: "destructive",
        title: "Tidak Dapat Menghapus Kategori",
        description: `Kategori ini masih memiliki ${deleteTargetCat.totalDocuments} dokumen arsip terkait. Silakan pindahkan dokumen terlebih dahulu atau nonaktifkan kategori.`,
      })
      setDeleteTargetCat(null)
      return
    }

    setCategories((prev) => prev.filter((c) => c.id !== deleteTargetCat.id))
    setDeleteTargetCat(null)
    toast({
      title: "Kategori Dihapus",
      description: `Kategori "${deleteTargetCat.name}" telah dihapus secara permanen.`,
    })
  }

  const filteredCategories = categories.filter((c) =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.description.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <AdminSidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <AdminHeader
          title="Kategori & Jenis Arsip"
          description="Konfigurasi klasifikasi kode surat, masa retensi arsip kelurahan, hak akses, dan tata kelola jenis persuratan."
          badgeText="Archive Types"
          actions={
            <Button
              onClick={handleOpenAdd}
              className="h-9 text-xs sm:text-sm bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm rounded-xl gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Tambah Kategori Baru
            </Button>
          }
        />

        {/* Search & Info Bar */}
        <Card className="border border-border/80 shadow-xs bg-card mb-5">
          <CardContent className="p-3 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode surat, nama kategori, atau perihal..."
                className="pl-9 pr-4 h-9 bg-background border-border rounded-xl text-xs sm:text-sm"
              />
            </div>

            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span>
                Total: <strong className="text-foreground">{categories.length}</strong> Kategori
              </span>
              <span>•</span>
              <span className="text-emerald-600 font-semibold">
                {categories.filter((c) => c.status === "active").length} Aktif
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Categories Table */}
        <Card className="border border-border/80 shadow-xs bg-card">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted/60 text-muted-foreground border-b border-border">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Kode</th>
                    <th className="px-3 py-3 font-semibold">Nama Kategori & Deskripsi</th>
                    <th className="px-3 py-3 font-semibold">Klasifikasi</th>
                    <th className="px-3 py-3 font-semibold">Masa Retensi</th>
                    <th className="px-3 py-3 font-semibold">Total Berkas</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filteredCategories.map((cat) => (
                    <tr key={cat.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="font-mono font-bold text-xs bg-muted border-border">
                          {cat.code}
                        </Badge>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-foreground text-xs">{cat.name}</div>
                        <div className="text-[11px] text-muted-foreground max-w-md line-clamp-1 mt-0.5">
                          {cat.description}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        {cat.classificationType === "Terbuka" && (
                          <Badge variant="secondary" className="text-[10px] bg-emerald-500/10 text-emerald-700 border-emerald-500/20">
                            Terbuka
                          </Badge>
                        )}
                        {cat.classificationType === "Terbatas" && (
                          <Badge variant="secondary" className="text-[10px] bg-amber-500/10 text-amber-700 border-amber-500/20">
                            Terbatas
                          </Badge>
                        )}
                        {cat.classificationType === "Rahasia" && (
                          <Badge variant="secondary" className="text-[10px] bg-rose-500/10 text-rose-700 border-rose-500/20">
                            Rahasia
                          </Badge>
                        )}
                      </td>
                      <td className="px-3 py-3 text-muted-foreground font-medium whitespace-nowrap">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-muted-foreground" />
                          {cat.retentionPeriod}
                        </span>
                      </td>
                      <td className="px-3 py-3 font-semibold text-foreground">
                        {cat.totalDocuments} Berkas
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={cat.status === "active"}
                            onCheckedChange={() => handleToggleStatus(cat.id)}
                            className="scale-75"
                          />
                          <span
                            className={`text-[11px] font-medium ${
                              cat.status === "active" ? "text-emerald-600" : "text-muted-foreground"
                            }`}
                          >
                            {cat.status === "active" ? "Aktif" : "Nonaktif"}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="w-7 h-7 hover:bg-primary/10 rounded-lg text-primary"
                            title="Edit Kategori"
                            onClick={() => handleOpenEdit(cat)}
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="w-7 h-7 hover:bg-destructive/10 rounded-lg text-destructive"
                            title="Hapus Kategori"
                            onClick={() => setDeleteTargetCat(cat)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

        {/* Modal: Add or Edit Category */}
        <Dialog
          open={isAddOpen || !!editingCat}
          onOpenChange={(open) => {
            if (!open) {
              setIsAddOpen(false)
              setEditingCat(null)
            }
          }}
        >
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <FolderTree className="w-4 h-4 text-primary" />
                {editingCat ? "Edit Kategori Arsip" : "Tambah Kategori / Jenis Arsip Baru"}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Tentukan kode singkatan, klasifikasi keamanan, dan masa simpan berkas.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={editingCat ? handleSaveEdit : handleSaveAdd} className="space-y-3.5 pt-2">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Kode Singkatan</Label>
                  <Input
                    required
                    placeholder="Contoh: SKTM"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    className="text-xs h-9 rounded-xl font-mono uppercase"
                    maxLength={6}
                  />
                </div>
                <div className="space-y-1.5 col-span-2">
                  <Label className="text-xs font-semibold">Nama Kategori</Label>
                  <Input
                    required
                    placeholder="Contoh: Surat Keterangan Tidak Mampu"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="text-xs h-9 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Sifat Klasifikasi</Label>
                  <Select
                    value={formData.classificationType}
                    onValueChange={(val: "Terbuka" | "Terbatas" | "Rahasia") =>
                      setFormData({ ...formData, classificationType: val })
                    }
                  >
                    <SelectTrigger className="h-9 text-xs rounded-xl">
                      <SelectValue placeholder="Klasifikasi" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="Terbuka">Terbuka</SelectItem>
                      <SelectItem value="Terbatas">Terbatas</SelectItem>
                      <SelectItem value="Rahasia">Rahasia</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Masa Retensi Arsip</Label>
                  <Select
                    value={formData.retentionPeriod}
                    onValueChange={(val) => setFormData({ ...formData, retentionPeriod: val })}
                  >
                    <SelectTrigger className="h-9 text-xs rounded-xl">
                      <SelectValue placeholder="Masa Retensi" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="1 Tahun">1 Tahun</SelectItem>
                      <SelectItem value="2 Tahun">2 Tahun</SelectItem>
                      <SelectItem value="3 Tahun">3 Tahun</SelectItem>
                      <SelectItem value="5 Tahun">5 Tahun</SelectItem>
                      <SelectItem value="10 Tahun">10 Tahun</SelectItem>
                      <SelectItem value="Permanen">Permanen (Abadi)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Deskripsi / Peruntukan Dokumen</Label>
                <Textarea
                  placeholder="Penjelasan ringkas jenis arsip yang masuk ke dalam kategori ini..."
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="text-xs rounded-xl"
                />
              </div>

              <DialogFooter className="pt-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setIsAddOpen(false)
                    setEditingCat(null)
                  }}
                  className="rounded-xl text-xs"
                >
                  Batal
                </Button>
                <Button type="submit" size="sm" className="bg-primary text-primary-foreground rounded-xl text-xs gap-1.5">
                  <Save className="w-3.5 h-3.5" />
                  {editingCat ? "Simpan Perubahan" : "Tambahkan Kategori"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Modal: Delete Confirmation */}
        <Dialog open={!!deleteTargetCat} onOpenChange={(open) => !open && setDeleteTargetCat(null)}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-destructive flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                Hapus Kategori Arsip?
              </DialogTitle>
              <DialogDescription className="text-xs">
                Apakah Anda yakin ingin menghapus jenis kategori ini dari sistem kearsipan?
              </DialogDescription>
            </DialogHeader>

            {deleteTargetCat && (
              <div className="space-y-3 pt-2 text-xs">
                <div className="p-3 bg-muted/40 rounded-xl border border-border">
                  <p className="font-bold text-foreground">{deleteTargetCat.name}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Kode: <strong>{deleteTargetCat.code}</strong> • Berkas Terkait:{" "}
                    <strong>{deleteTargetCat.totalDocuments} Dokumen</strong>
                  </p>
                </div>

                {deleteTargetCat.totalDocuments > 0 && (
                  <p className="text-destructive font-medium text-[11px]">
                    * Kategori ini masih memiliki dokumen aktif. Anda tidak dapat menghapusnya sebelum memindahkan arsip tersebut.
                  </p>
                )}

                <DialogFooter className="pt-2 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setDeleteTargetCat(null)}
                    className="rounded-xl text-xs"
                  >
                    Batal
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={deleteTargetCat.totalDocuments > 0}
                    onClick={handleDeleteCategory}
                    className="rounded-xl text-xs gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus Kategori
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

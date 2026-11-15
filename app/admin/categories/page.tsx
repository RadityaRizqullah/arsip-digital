"use client"

import { useState, useEffect } from "react"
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
  Tag,
  X,
  ChevronDown,
  ChevronRight,
  PowerOff,
  Power,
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
import { useToast } from "@/hooks/use-toast"

export interface ClassificationCode {
  id: string
  categoryId: string
  code: string
  createdAt: string
}

export interface CategoryDetail {
  id: string
  code: string
  name: string
  description: string
  retentionPeriod: string
  classificationType: "Terbuka" | "Terbatas" | "Rahasia"
  status: "active" | "inactive"
  documentCount: number
  classificationCodes: ClassificationCode[]
}

export default function AdminCategoriesPage() {
  const { toast } = useToast()
  const [categories, setCategories] = useState<CategoryDetail[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")

  const [isAddOpen, setIsAddOpen] = useState(false)
  const [editingCat, setEditingCat] = useState<CategoryDetail | null>(null)
  const [deleteTargetCat, setDeleteTargetCat] = useState<CategoryDetail | null>(null)

  const [formData, setFormData] = useState({
    code: "",
    name: "",
    description: "",
    retentionPeriod: "5 Tahun",
    classificationType: "Terbuka" as "Terbuka" | "Terbatas" | "Rahasia",
    status: "active" as "active" | "inactive",
  })

  // Classification codes panel state
  const [expandedCatId, setExpandedCatId] = useState<string | null>(null)
  const [newCodeInput, setNewCodeInput] = useState("")
  const [editingCode, setEditingCode] = useState<{ id: string; value: string } | null>(null)
  const [codesLoading, setCodesLoading] = useState(false)
  const [deleteTargetCode, setDeleteTargetCode] = useState<{
    codeId: string
    code: string
    categoryId: string
    categoryName: string
  } | null>(null)

  useEffect(() => {
    loadCategories()
  }, [])

  const loadCategories = async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/categories")
      const data = await res.json()
      if (data.success) {
        setCategories(
          data.categories.map((c: any) => ({
            id: c.id,
            code: c.code,
            name: c.name,
            description: c.description,
            retentionPeriod: "5 Tahun",
            classificationType: "Terbuka",
            status: c.active === false ? "inactive" : "active",
            documentCount: c.documentCount ?? 0,
            classificationCodes: (c.classificationCodes || []).map((cc: any) => ({
              id: cc.id,
              code: cc.code,
              categoryId: c.id,
              createdAt: cc.createdAt,
            })),
          }))
        )
      }
    } catch (e) {
      toast({
        title: "Gagal memuat kategori",
        description: "Silakan coba lagi.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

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
    setFormData({
      code: cat.code,
      name: cat.name,
      description: cat.description,
      retentionPeriod: cat.retentionPeriod,
      classificationType: cat.classificationType,
      status: cat.status,
    })
    setEditingCat(cat)
  }

  const [isLoading, setIsLoading] = useState(false)

  const handleSaveAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name) {
      toast({
        title: "Form tidak lengkap",
        description: "Nama kategori wajib diisi.",
        variant: "destructive",
      })
      return
    }
    setIsLoading(true)
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })
      const data = await res.json()
      if (!data.success) throw new Error(data.error)
      toast({
        title: "Berhasil",
        description: "Kategori baru ditambahkan.",
      })
      setIsAddOpen(false)
      loadCategories()
    } catch (e) {
      toast({
        title: "Gagal",
        description: "Gagal menambah kategori.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingCat) return
    if (!formData.code || !formData.name) {
      toast({
        title: "Form tidak lengkap",
        description: "Kode dan nama kategori wajib diisi.",
        variant: "destructive",
      })
      return
    }
    setIsLoading(true)
    try {
      const res = await fetch(`/api/categories/${editingCat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: formData.code,
          name: formData.name,
          description: formData.description,
          active: formData.status === "active",
        }),
      })
      const data = await res.json()
      if (!data.success) throw new Error(data.error)
      toast({
        title: "Berhasil",
        description: "Kategori berhasil diperbarui.",
      })
      setEditingCat(null)
      loadCategories()
    } catch (e) {
      toast({
        title: "Gagal",
        description: "Gagal memperbarui kategori.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleDeleteCategory = async () => {
    if (!deleteTargetCat) return
    try {
      const res = await fetch(`/api/categories/${deleteTargetCat.id}`, {
        method: "DELETE",
      })
      const data = await res.json()
      if (!data.success) throw new Error(data.error)
      toast({
        title: "Berhasil",
        description: "Kategori dan kode klasifikasi dihapus.",
      })
      setDeleteTargetCat(null)
      loadCategories()
    } catch (e) {
      toast({
        title: "Gagal",
        description: "Gagal menghapus kategori.",
        variant: "destructive",
      })
    }
  }

  // Code management handlers
  const handleAddCode = async (catId: string) => {
    if (!newCodeInput.trim()) return
    setCodesLoading(true)
    try {
      const res = await fetch(`/api/categories/${catId}/classification-codes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoryId: catId, code: newCodeInput.trim() }),
      })
      const data = await res.json()
      if (!data.success) throw new Error(data.error)
      setNewCodeInput("")
      toast({ title: "Berhasil", description: "Kode klasifikasi ditambahkan." })
      loadCategories()
    } catch (e) {
      toast({
        title: "Gagal",
        description: "Gagal menambah kode klasifikasi.",
        variant: "destructive",
      })
    } finally {
      setCodesLoading(false)
    }
  }

  const handleUpdateCode = async () => {
    if (!editingCode) return
    setCodesLoading(true)
    try {
      const res = await fetch(`/api/classification-codes/${editingCode.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: editingCode.value }),
      })
      const data = await res.json()
      if (!data.success) throw new Error(data.error)
      toast({ title: "Berhasil", description: "Kode klasifikasi diupdate." })
      setEditingCode(null)
      loadCategories()
    } catch (e) {
      toast({
        title: "Gagal",
        description: "Gagal mengupdate kode klasifikasi.",
        variant: "destructive",
      })
    } finally {
      setCodesLoading(false)
    }
  }

  const handleDeleteCode = async () => {
    if (!deleteTargetCode) return
    setCodesLoading(true)
    try {
      const res = await fetch(`/api/classification-codes/${deleteTargetCode.codeId}`, {
        method: "DELETE",
      })
      const data = await res.json()
      if (!data.success) throw new Error(data.error)
      toast({ title: "Berhasil", description: "Kode klasifikasi dihapus." })
      setDeleteTargetCode(null)
      loadCategories()
    } catch (e) {
      toast({
        title: "Gagal",
        description: "Gagal menghapus kode klasifikasi.",
        variant: "destructive",
      })
    } finally {
      setCodesLoading(false)
    }
  }

  const handleToggleActive = async (cat: CategoryDetail) => {
    const newActive = cat.status !== "active"
    try {
      const res = await fetch(`/api/categories/${cat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: newActive }),
      })
      const data = await res.json()
      if (!data.success) throw new Error(data.error)
      toast({
        title: "Berhasil",
        description: newActive ? "Kategori diaktifkan." : "Kategori dinonaktifkan.",
      })
      loadCategories()
    } catch {
      toast({ title: "Gagal", description: "Gagal mengubah status kategori.", variant: "destructive" })
    }
  }

  const filtered = categories.filter((c) =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.code.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <AdminSidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64 space-y-5">
        <AdminHeader
          title="Manajemen Kategori"
          description="Kelola klasifikasi dan kode arsip dokumen."
          badgeText="Kategori"
          actions={
            <Button onClick={handleOpenAdd} className="h-9 text-xs sm:text-sm bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm rounded-xl gap-1.5">
              <Plus className="w-4 h-4" />
              + Tambah Kategori
            </Button>
          }
        />

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Total Kategori", value: categories.length, icon: <FolderTree className="w-4 h-4" />, color: "text-primary" },
            { label: "Aktif", value: categories.filter((c) => c.status === "active").length, icon: <CheckCircle2 className="w-4 h-4" />, color: "text-emerald-500" },
            { label: "Nonaktif", value: categories.filter((c) => c.status === "inactive").length, icon: <AlertTriangle className="w-4 h-4" />, color: "text-amber-500" },
            { label: "Kode Klasifikasi", value: categories.reduce((s, c) => s + c.classificationCodes.length, 0), icon: <Tag className="w-4 h-4" />, color: "text-blue-500" },
          ].map((s) => (
            <Card key={s.label} className="p-4 rounded-2xl border border-border/60">
              <div className={`${s.color} mb-1`}>{s.icon}</div>
              <div className="text-2xl font-bold text-foreground">{s.value}</div>
              <div className="text-xs text-muted-foreground">{s.label}</div>
            </Card>
          ))}
        </div>

        {/* Content */}
        <Card className="rounded-2xl border border-border/60">
          <div className="p-4 border-b border-border/60">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-foreground">Daftar Kategori Arsip</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Klik ikon <Tag className="w-3 h-3 inline" /> pada setiap baris untuk mengelola kode klasifikasi.
                </p>
              </div>
              <Button onClick={handleOpenAdd} className="rounded-xl text-xs font-bold gap-1.5" size="sm">
                <Plus className="w-3.5 h-3.5" /> Tambah Kategori
              </Button>
            </div>
          </div>
          <div className="px-4 pt-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                placeholder="Cari kategori..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-8 text-xs rounded-xl"
              />
            </div>
          </div>
          <CardContent className="pt-0">
            {loading ? (
              <div className="text-center py-10 text-sm text-muted-foreground">Memuat...</div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-10 text-sm text-muted-foreground">
                {searchQuery ? "Kategori tidak ditemukan." : "Belum ada kategori. Klik tombol di atas untuk menambah."}
              </div>
            ) : (
              <div className="divide-y divide-border/60">
                {filtered.map((cat) => (
                  <div key={cat.id} className="p-4 hover:bg-muted/30 transition-colors">
                    <div className="flex items-start gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold text-foreground text-sm">{cat.code}</h3>
                          <Badge variant="outline" className="text-[10px] px-2 py-0.5 rounded-full">
                            {cat.status === "active" ? "Aktif" : "Nonaktif"}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mb-1">{cat.name}</p>
                        <p className="text-[11px] text-muted-foreground">{cat.description}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button variant="ghost" size="sm" onClick={() => handleOpenEdit(cat)} className="h-8 w-8 p-0 rounded-lg text-muted-foreground hover:text-foreground">
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleToggleActive(cat)}
                          className={`h-8 w-8 p-0 rounded-lg ${cat.status === "active" ? "text-muted-foreground hover:text-amber-500" : "text-amber-500 hover:text-emerald-500"}`}
                          title={cat.status === "active" ? "Nonaktifkan kategori" : "Aktifkan kategori"}
                        >
                          {cat.status === "active" ? <PowerOff className="w-4 h-4" /> : <Power className="w-4 h-4" />}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeleteTargetCat(cat)} className="h-8 w-8 p-0 rounded-lg text-muted-foreground hover:text-destructive">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>

                    {/* Classification codes */}
                    <div className="mt-3 ml-10">
                      <button
                        className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1.5"
                        onClick={() =>
                          setExpandedCatId(expandedCatId === cat.id ? null : cat.id)
                        }
                      >
                        {expandedCatId === cat.id ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                        Kode Klasifikasi ({cat.classificationCodes.length})
                      </button>

                      {expandedCatId === cat.id && (
                        <div className="mt-3 space-y-2">
                          <div className="flex items-center gap-2">
                            <Input
                              placeholder="Kode baru..."
                              value={newCodeInput}
                              onChange={(e) => setNewCodeInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleAddCode(cat.id)
                              }}
                              className="h-7 text-xs"
                            />
                            <Button onClick={() => handleAddCode(cat.id)} size="sm" className="h-7 text-xs" disabled={codesLoading}>
                              <Plus className="w-3.5 h-3.5" />
                            </Button>
                          </div>

                          <div className="space-y-1.5">
                            {cat.classificationCodes.map((cc) => (
                              <div key={cc.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-background border border-border/60">
                                <div className="flex items-center gap-2">
                                  <Lock className="w-3 h-3 text-muted-foreground" />
                                  <span className="text-xs font-mono">{cc.code}</span>
                                  <span className="text-[10px] text-muted-foreground">ID: {cc.id.slice(0, 8)}</span>
                                </div>
                                <div className="flex items-center gap-1">
                                  <button
                                    className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                                    title="Edit kode"
                                    onClick={() => setEditingCode({ id: cc.id, value: cc.code })}
                                  >
                                    <Edit className="w-3 h-3" />
                                  </button>
                                  <button
                                    className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-destructive transition-colors"
                                    title="Hapus kode"
                                    onClick={() =>
                                      setDeleteTargetCode({
                                        codeId: cc.id,
                                        code: cc.code,
                                        categoryId: cat.id,
                                        categoryName: cat.name,
                                      })
                                    }
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Add Category Dialog */}
        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogContent className="max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold">Tambah Kategori Baru</DialogTitle>
              <DialogDescription className="text-xs">Isi data kategori arsip baru.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSaveAdd} className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Kode Kategori *</Label>
                  <Input
                    placeholder="Contoh: SKD"
                    value={formData.code}
                    onChange={(e) => setFormData((p) => ({ ...p, code: e.target.value }))}
                    className="h-8 text-xs rounded-xl uppercase"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Nama Kategori *</Label>
                  <Input
                    placeholder="Contoh: Surat Keterangan Domisili"
                    value={formData.name}
                    onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                    className="h-8 text-xs rounded-xl"
                    required
                  />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <Label className="text-xs font-semibold">Deskripsi</Label>
                  <Textarea
                    placeholder="Deskripsi singkat kategori..."
                    value={formData.description}
                    onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
                    className="h-20 text-xs rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Status</Label>
                  <Select
                    value={formData.status}
                    onValueChange={(v) => setFormData((p) => ({ ...p, status: v as any }))}
                  >
                    <SelectTrigger className="h-8 text-xs rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Aktif</SelectItem>
                      <SelectItem value="inactive">Nonaktif</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Jumlah Retensi</Label>
                  <Select
                    value={formData.retentionPeriod}
                    onValueChange={(v) => setFormData((p) => ({ ...p, retentionPeriod: v }))}
                  >
                    <SelectTrigger className="h-8 text-xs rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1 Tahun">1 Tahun</SelectItem>
                      <SelectItem value="3 Tahun">3 Tahun</SelectItem>
                      <SelectItem value="5 Tahun">5 Tahun</SelectItem>
                      <SelectItem value="10 Tahun">10 Tahun</SelectItem>
                      <SelectItem value="Permanen">Permanen</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <Label className="text-xs font-semibold">Jenis Klasifikasi</Label>
                  <Select
                    value={formData.classificationType}
                    onValueChange={(v) => setFormData((p) => ({ ...p, classificationType: v as any }))}
                  >
                    <SelectTrigger className="h-8 text-xs rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Terbuka">Terbuka</SelectItem>
                      <SelectItem value="Terbatas">Terbatas</SelectItem>
                      <SelectItem value="Rahasia">Rahasia</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => setIsAddOpen(false)} className="rounded-xl text-xs h-8">
                  Batal
                </Button>
                <Button type="submit" className="rounded-xl text-xs h-8 gap-1.5" disabled={isLoading}>
                  <Save className="w-3.5 h-3.5" /> Simpan
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Edit Category Dialog */}
        <Dialog open={!!editingCat} onOpenChange={(o) => !o && setEditingCat(null)}>
          <DialogContent className="max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold">Edit Kategori</DialogTitle>
              <DialogDescription className="text-xs">Ubah data kategori arsip.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSaveEdit} className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5 md:col-span-2">
                  <Label className="text-xs font-semibold">Kode Kategori *</Label>
                  <Input
                    placeholder="Contoh: SKD"
                    value={formData.code}
                    onChange={(e) => setFormData((p) => ({ ...p, code: e.target.value }))}
                    className="h-8 text-xs rounded-xl uppercase"
                    required
                  />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <Label className="text-xs font-semibold">Nama Kategori *</Label>
                  <Input
                    placeholder="Nama lengkap kategori..."
                    value={formData.name}
                    onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                    className="h-8 text-xs rounded-xl"
                    required
                  />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <Label className="text-xs font-semibold">Deskripsi</Label>
                  <Textarea
                    placeholder="Deskripsi singkat kategori..."
                    value={formData.description}
                    onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
                    className="h-20 text-xs rounded-xl"
                  />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <Label className="text-xs font-semibold">Jumlah Retensi</Label>
                  <Select
                    value={formData.retentionPeriod}
                    onValueChange={(v) => setFormData((p) => ({ ...p, retentionPeriod: v }))}
                  >
                    <SelectTrigger className="h-8 text-xs rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1 Tahun">1 Tahun</SelectItem>
                      <SelectItem value="3 Tahun">3 Tahun</SelectItem>
                      <SelectItem value="5 Tahun">5 Tahun</SelectItem>
                      <SelectItem value="10 Tahun">10 Tahun</SelectItem>
                      <SelectItem value="Permanen">Permanen</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <Label className="text-xs font-semibold">Jenis Klasifikasi</Label>
                  <Select
                    value={formData.classificationType}
                    onValueChange={(v) => setFormData((p) => ({ ...p, classificationType: v as any }))}
                  >
                    <SelectTrigger className="h-8 text-xs rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Terbuka">Terbuka</SelectItem>
                      <SelectItem value="Terbatas">Terbatas</SelectItem>
                      <SelectItem value="Rahasia">Rahasia</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <Label className="text-xs font-semibold">Status</Label>
                  <Select
                    value={formData.status}
                    onValueChange={(v) => setFormData((p) => ({ ...p, status: v as any }))}
                  >
                    <SelectTrigger className="h-8 text-xs rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Aktif</SelectItem>
                      <SelectItem value="inactive">Nonaktif</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => setEditingCat(null)} className="rounded-xl text-xs h-8">
                  Batal
                </Button>
                <Button type="submit" className="rounded-xl text-xs h-8 gap-1.5" disabled={isLoading}>
                  <Save className="w-3.5 h-3.5" /> Update
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Delete Category Confirm */}
        <Dialog open={!!deleteTargetCat} onOpenChange={(o) => !o && setDeleteTargetCat(null)}>
          <DialogContent className="max-w-sm rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-destructive">Hapus Kategori</DialogTitle>
              <DialogDescription className="text-xs">
                Hapus kategori <strong>"{deleteTargetCat?.name}"</strong>? Semua kode klasifikasi yang terhubung juga akan dihapus. Tindakan ini tidak dapat dibatalkan.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setDeleteTargetCat(null)} className="rounded-xl text-xs h-8">
                Batal
              </Button>
              <Button variant="destructive" onClick={handleDeleteCategory} className="rounded-xl text-xs h-8 gap-1.5">
                <Trash2 className="w-3.5 h-3.5" /> Hapus
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Code Confirm */}
        <Dialog open={!!deleteTargetCode} onOpenChange={(o) => !o && setDeleteTargetCode(null)}>
          <DialogContent className="max-w-sm rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-destructive">Hapus Kode Klasifikasi</DialogTitle>
              <DialogDescription className="text-xs">
                Hapus kode <strong className="font-mono">"{deleteTargetCode?.code}"</strong> dari kategori{" "}
                <strong>"{deleteTargetCode?.categoryName}"</strong>? Tindakan ini tidak dapat dibatalkan.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setDeleteTargetCode(null)} className="rounded-xl text-xs h-8">
                Batal
              </Button>
              <Button variant="destructive" onClick={handleDeleteCode} className="rounded-xl text-xs h-8 gap-1.5" disabled={codesLoading}>
                <Trash2 className="w-3.5 h-3.5" /> Hapus
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Classification Code Dialog */}
        <Dialog open={!!editingCode} onOpenChange={(o) => !o && setEditingCode(null)}>
          <DialogContent className="max-w-sm rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold">Edit Kode Klasifikasi</DialogTitle>
              <DialogDescription className="text-xs">Ubah nilai kode klasifikasi.</DialogDescription>
            </DialogHeader>
            <div className="space-y-3 pt-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Kode Klasifikasi</Label>
                <Input
                  value={editingCode?.value ?? ""}
                  onChange={(e) =>
                    setEditingCode((prev) => (prev ? { ...prev, value: e.target.value } : null))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleUpdateCode()
                  }}
                  placeholder="Contoh: 001.A"
                  className="h-8 text-xs rounded-xl font-mono"
                  autoFocus
                />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button
                variant="outline"
                onClick={() => setEditingCode(null)}
                className="rounded-xl text-xs h-8"
              >
                Batal
              </Button>
              <Button
                onClick={handleUpdateCode}
                className="rounded-xl text-xs h-8 gap-1.5"
                disabled={codesLoading || !editingCode?.value.trim()}
              >
                <Save className="w-3.5 h-3.5" /> Simpan
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  )
}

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
            status: c.active ? "active" : "inactive",
            documentCount: c.documentcount || 0,
            classificationCodes: c.classificationCodes || [],
          }))
        )
      }
    } catch (e) {
      toast({ variant: "destructive", title: "Gagal memuat kategori", description: "Silakan coba lagi." })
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
    setEditingCat(cat)
    setFormData({
      code: cat.code,
      name: cat.name,
      description: cat.description,
      retentionPeriod: "5 Tahun",
      classificationType: "Terbuka",
      status: cat.status,
    })
  }

  const handleSaveAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name || !formData.code) {
      toast({
        variant: "destructive",
        title: "Lengkapi Data",
        description: "Kode dan Nama Kategori wajib diisi.",
      })
      return
    }

    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: formData.code.toUpperCase(),
          name: formData.name,
          description: formData.description,
          active: formData.status === "active",
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error ?? "Gagal menambah kategori.")
      toast({
        title: "Kategori Berhasil Ditambahkan",
        description: `Kategori "${formData.name}" (${formData.code.toUpperCase()}) siap digunakan.`,
      })
      setIsAddOpen(false)
      loadCategories()
    } catch (err) {
      toast({ variant: "destructive", title: "Gagal menambah", description: err instanceof Error ? err.message : "Silakan coba lagi." })
    }
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingCat) return

    try {
      const res = await fetch(`/api/categories/${editingCat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: formData.code.toUpperCase(),
          name: formData.name,
          description: formData.description,
          active: formData.status === "active",
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error ?? "Gagal memperbarui kategori.")
      toast({
        title: "Kategori Berhasil Diperbarui",
        description: `Informasi kategori "${formData.name}" telah disimpan.`,
      })
      setEditingCat(null)
      loadCategories()
    } catch (err) {
      toast({ variant: "destructive", title: "Gagal memperbarui", description: err instanceof Error ? err.message : "Silakan coba lagi." })
    }
  }

  const handleToggleStatus = async (id: string) => {
    try {
      const cat = categories.find((c) => c.id === id)
      if (!cat) return
      const newStatus = cat.status === "active" ? "inactive" : "active"
      await fetch(`/api/categories/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: newStatus === "active" }),
      })
      setCategories((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status: newStatus } : c))
      )
    } catch {
      toast({ variant: "destructive", title: "Gagal mengubah status" })
    }
  }

  const handleDeleteCategory = async () => {
    if (!deleteTargetCat) return
    try {
      const res = await fetch(`/api/categories/${deleteTargetCat.id}`, { method: "DELETE" })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error ?? "Gagal menghapus kategori.")
      toast({ title: "Kategori dihapus", description: `"${deleteTargetCat.name}" telah dihapus.` })
      setDeleteTargetCat(null)
      loadCategories()
    } catch (err) {
      toast({ variant: "destructive", title: "Gagal menghapus", description: err instanceof Error ? err.message : "Silakan coba lagi." })
    }
  }

  // -- Classification codes handlers --

  const toggleExpand = (catId: string) => {
    setExpandedCatId((prev) => (prev === catId ? null : catId))
    setNewCodeInput("")
    setEditingCode(null)
  }

  const handleAddCode = async (categoryId: string) => {
    const code = newCodeInput.trim()
    if (!code) return
    setCodesLoading(true)
    try {
      const res = await fetch(`/api/categories/${categoryId}/classification-codes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error ?? "Gagal menambah kode.")
      toast({ title: "Kode Klasifikasi Ditambahkan", description: `Kode "${data.codeEntry.code}" berhasil ditambahkan.` })
      setNewCodeInput("")
      setCategories((prev) =>
        prev.map((c) =>
          c.id === categoryId
            ? { ...c, classificationCodes: [...c.classificationCodes, data.codeEntry].sort((a, b) => a.code.localeCompare(b.code)) }
            : c
        )
      )
    } catch (err) {
      toast({ variant: "destructive", title: "Gagal menambah kode", description: err instanceof Error ? err.message : "Silakan coba lagi." })
    } finally {
      setCodesLoading(false)
    }
  }

  const handleEditCodeSave = async (categoryId: string) => {
    if (!editingCode) return
    const code = editingCode.value.trim()
    if (!code) return
    setCodesLoading(true)
    try {
      const res = await fetch(`/api/categories/${categoryId}/classification-codes/${editingCode.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error ?? "Gagal memperbarui kode.")
      toast({ title: "Kode Diperbarui", description: `Kode klasifikasi berhasil diperbarui menjadi "${data.codeEntry.code}".` })
      setEditingCode(null)
      setCategories((prev) =>
        prev.map((c) =>
          c.id === categoryId
            ? {
                ...c,
                classificationCodes: c.classificationCodes
                  .map((cc) => (cc.id === editingCode.id ? data.codeEntry : cc))
                  .sort((a, b) => a.code.localeCompare(b.code)),
              }
            : c
        )
      )
    } catch (err) {
      toast({ variant: "destructive", title: "Gagal memperbarui kode", description: err instanceof Error ? err.message : "Silakan coba lagi." })
    } finally {
      setCodesLoading(false)
    }
  }

  const handleDeleteCode = async () => {
    if (!deleteTargetCode) return
    setCodesLoading(true)
    try {
      const res = await fetch(
        `/api/categories/${deleteTargetCode.categoryId}/classification-codes/${deleteTargetCode.codeId}`,
        { method: "DELETE" }
      )
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error ?? "Gagal menghapus kode.")
      toast({ title: "Kode Dihapus", description: `Kode "${deleteTargetCode.code}" telah dihapus.` })
      setCategories((prev) =>
        prev.map((c) =>
          c.id === deleteTargetCode.categoryId
            ? { ...c, classificationCodes: c.classificationCodes.filter((cc) => cc.id !== deleteTargetCode.codeId) }
            : c
        )
      )
      setDeleteTargetCode(null)
    } catch (err) {
      toast({ variant: "destructive", title: "Gagal menghapus kode", description: err instanceof Error ? err.message : "Silakan coba lagi." })
    } finally {
      setCodesLoading(false)
    }
  }

  const filtered = categories.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.code.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="flex min-h-screen bg-background">
      <AdminSidebar />
      <div className="flex-1 flex flex-col lg:ml-64">
        <AdminHeader
          title="Manajemen Kategori"
          description="Kelola klasifikasi dan kode arsip dokumen."
        />
        <main className="flex-1 p-4 md:p-6 space-y-5">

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

          {/* Header bar */}
          <Card className="rounded-2xl border border-border/60">
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base font-bold">Daftar Kategori Arsip</CardTitle>
                  <CardDescription className="text-xs">
                    Klik ikon <Tag className="w-3 h-3 inline" /> pada setiap baris untuk mengelola kode klasifikasi.
                  </CardDescription>
                </div>
                <Button onClick={handleOpenAdd} className="rounded-xl text-xs font-bold gap-1.5" size="sm">
                  <Plus className="w-3.5 h-3.5" /> Tambah Kategori
                </Button>
              </div>
              <div className="relative mt-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input
                  placeholder="Cari kategori..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 h-8 text-xs rounded-xl"
                />
              </div>
            </CardHeader>

            <CardContent className="pt-0">
              {loading ? (
                <div className="text-center py-10 text-sm text-muted-foreground">Memuat...</div>
              ) : filtered.length === 0 ? (
                <div className="text-center py-10 text-sm text-muted-foreground">
                  {searchQuery ? "Kategori tidak ditemukan." : "Belum ada kategori. Tambahkan kategori pertama."}
                </div>
              ) : (
                <div className="space-y-3">
                  {filtered.map((cat) => {
                    const isExpanded = expandedCatId === cat.id
                    return (
                      <div
                        key={cat.id}
                        className="border border-border/60 rounded-xl overflow-hidden"
                      >
                        {/* Category row */}
                        <div className="flex items-center gap-3 p-4 bg-card hover:bg-muted/30 transition-colors">
                          <div className="flex-shrink-0 w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                            <FolderTree className="w-4 h-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-semibold text-foreground truncate">{cat.name}</span>
                              <Badge variant="outline" className="text-[10px] font-mono px-1.5 py-0">{cat.code}</Badge>
                              <Badge
                                variant="outline"
                                className={`text-[10px] px-1.5 py-0 ${
                                  cat.status === "active"
                                    ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                                    : "bg-red-500/10 text-red-500 border-red-500/20"
                                }`}
                              >
                                {cat.status === "active" ? "Aktif" : "Nonaktif"}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-3 mt-0.5">
                              <span className="text-xs text-muted-foreground truncate">{cat.description || "—"}</span>
                              <span className="text-xs text-muted-foreground whitespace-nowrap">
                                <FileText className="w-3 h-3 inline mr-0.5" />
                                {cat.documentCount} dok.
                              </span>
                              <span className="text-xs text-blue-500 whitespace-nowrap">
                                <Tag className="w-3 h-3 inline mr-0.5" />
                                {cat.classificationCodes.length} kode
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 flex-shrink-0">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 rounded-lg text-blue-500 hover:text-blue-600 hover:bg-blue-500/10"
                              title="Kelola Kode Klasifikasi"
                              onClick={() => toggleExpand(cat.id)}
                            >
                              <Tag className="w-3.5 h-3.5" />
                            </Button>
                            <Switch
                              checked={cat.status === "active"}
                              onCheckedChange={() => handleToggleStatus(cat.id)}
                              className="scale-75"
                            />
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 rounded-lg"
                              onClick={() => handleOpenEdit(cat)}
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 rounded-lg text-destructive hover:text-destructive"
                              onClick={() => setDeleteTargetCat(cat)}
                              disabled={cat.documentCount > 0}
                              title={cat.documentCount > 0 ? "Tidak bisa dihapus (ada dokumen)" : "Hapus"}
                            >
                              {cat.documentCount > 0 ? <Lock className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 rounded-lg text-muted-foreground"
                              onClick={() => toggleExpand(cat.id)}
                            >
                              {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                            </Button>
                          </div>
                        </div>

                        {/* Classification Codes Panel */}
                        {isExpanded && (
                          <div className="border-t border-border/60 bg-muted/20 p-4 space-y-3">
                            <div className="flex items-center gap-2 mb-2">
                              <Tag className="w-3.5 h-3.5 text-blue-500" />
                              <span className="text-xs font-semibold text-foreground">Kode Klasifikasi</span>
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-blue-500/10 text-blue-600 border-blue-500/20">
                                {cat.classificationCodes.length} kode
                              </Badge>
                            </div>

                            {/* Existing codes */}
                            {cat.classificationCodes.length === 0 ? (
                              <p className="text-xs text-muted-foreground italic">
                                Belum ada kode klasifikasi. Tambahkan kode di bawah.
                              </p>
                            ) : (
                              <div className="flex flex-wrap gap-2">
                                {cat.classificationCodes.map((cc) => (
                                  <div key={cc.id} className="flex items-center gap-1">
                                    {editingCode?.id === cc.id ? (
                                      <div className="flex items-center gap-1">
                                        <Input
                                          value={editingCode.value}
                                          onChange={(e) =>
                                            setEditingCode({ id: cc.id, value: e.target.value })
                                          }
                                          className="h-6 text-xs font-mono w-28 rounded-lg px-2"
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter") handleEditCodeSave(cat.id)
                                            if (e.key === "Escape") setEditingCode(null)
                                          }}
                                          autoFocus
                                          disabled={codesLoading}
                                        />
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          className="h-6 w-6 rounded-lg text-emerald-500"
                                          onClick={() => handleEditCodeSave(cat.id)}
                                          disabled={codesLoading}
                                        >
                                          <Save className="w-3 h-3" />
                                        </Button>
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          className="h-6 w-6 rounded-lg"
                                          onClick={() => setEditingCode(null)}
                                        >
                                          <X className="w-3 h-3" />
                                        </Button>
                                      </div>
                                    ) : (
                                      <Badge
                                        variant="outline"
                                        className="text-xs font-mono px-2 py-0.5 bg-background border-border group flex items-center gap-1.5 hover:border-primary/40 transition-colors"
                                      >
                                        {cc.code}
                                        <button
                                          className="text-muted-foreground hover:text-foreground transition-colors"
                                          title="Edit kode"
                                          onClick={() => setEditingCode({ id: cc.id, value: cc.code })}
                                        >
                                          <Edit className="w-2.5 h-2.5" />
                                        </button>
                                        <button
                                          className="text-muted-foreground hover:text-destructive transition-colors"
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
                                          <X className="w-2.5 h-2.5" />
                                        </button>
                                      </Badge>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Add new code row */}
                            <div className="flex items-center gap-2 pt-1">
                              <Input
                                placeholder="Contoh: PC.01.09"
                                value={newCodeInput}
                                onChange={(e) => setNewCodeInput(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") handleAddCode(cat.id)
                                }}
                                className="h-7 text-xs font-mono rounded-lg w-40"
                                disabled={codesLoading}
                              />
                              <Button
                                size="sm"
                                className="h-7 text-xs rounded-lg gap-1"
                                onClick={() => handleAddCode(cat.id)}
                                disabled={codesLoading || !newCodeInput.trim()}
                              >
                                <Plus className="w-3 h-3" /> Tambah Kode
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </main>
      </div>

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
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Nama Kategori *</Label>
              <Input
                placeholder="Nama lengkap kategori"
                value={formData.name}
                onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                className="h-8 text-xs rounded-xl"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Deskripsi</Label>
              <Textarea
                placeholder="Deskripsi singkat kategori (opsional)"
                value={formData.description}
                onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
                className="text-xs rounded-xl min-h-[72px] resize-none"
              />
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)} className="rounded-xl text-xs h-8">
                Batal
              </Button>
              <Button type="submit" className="rounded-xl text-xs h-8 gap-1.5">
                <Save className="w-3.5 h-3.5" /> Simpan Kategori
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
            <DialogDescription className="text-xs">Perbarui informasi kategori arsip.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-4 pt-2">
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
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Nama Kategori *</Label>
              <Input
                placeholder="Nama lengkap kategori"
                value={formData.name}
                onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                className="h-8 text-xs rounded-xl"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Deskripsi</Label>
              <Textarea
                placeholder="Deskripsi singkat kategori (opsional)"
                value={formData.description}
                onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
                className="text-xs rounded-xl min-h-[72px] resize-none"
              />
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setEditingCat(null)} className="rounded-xl text-xs h-8">
                Batal
              </Button>
              <Button type="submit" className="rounded-xl text-xs h-8 gap-1.5">
                <Save className="w-3.5 h-3.5" /> Simpan Perubahan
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
    </div>
  )
}

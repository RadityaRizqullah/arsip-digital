"use client"

import { useState, useEffect } from "react"
import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { AdminHeader } from "@/components/admin/admin-header"
import {
  Users,
  UserPlus,
  Edit,
  Search,
  KeyRound,
  Save,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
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
import { Switch } from "@/components/ui/switch"
import { useToast } from "@/hooks/use-toast"

interface User {
  id: string
  name: string
  identifier: string
  nip: string
  email: string
  phone: string
  role: "admin" | "asn"
  department: string
  active: boolean
  lastLogin: string | null
  createdAt: string
}

export default function AdminUsersPage() {
  const { toast } = useToast()
  const [users, setUsers] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [roleFilter, setRoleFilter] = useState<string>("all")
  const [statusFilter, setStatusFilter] = useState<string>("all")

  // Modals state
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [resetPassUser, setResetPassUser] = useState<User | null>(null)
  const [newPassword, setNewPassword] = useState("")

  // Form State
  const [formData, setFormData] = useState({
    nip: "",
    name: "",
    identifier: "",
    password: "",
    email: "",
    phone: "",
    role: "asn" as "admin" | "asn",
    department: "",
    active: true,
  })

  const fetchUsers = async () => {
    setIsLoading(true)
    try {
      const res = await fetch("/api/admin/users")
      const data = await res.json()
      if (data.success) {
        setUsers(data.users)
      } else {
        toast({ variant: "destructive", title: "Gagal memuat data", description: data.error || "Terjadi kesalahan." })
      }
    } catch {
      toast({ variant: "destructive", title: "Gagal memuat data", description: "Tidak dapat terhubung ke server." })
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [])

  const handleOpenAdd = () => {
    setFormData({
      nip: "",
      name: "",
      identifier: "",
      password: "",
      email: "",
      phone: "",
      role: "asn",
      department: "",
      active: true,
    })
    setIsAddOpen(true)
  }

  const handleOpenEdit = (user: User) => {
    setEditingUser(user)
    setFormData({
      nip: user.nip,
      name: user.name,
      identifier: user.identifier,
      password: "",
      email: user.email,
      phone: user.phone,
      role: user.role,
      department: user.department,
      active: user.active,
    })
  }

  const handleSaveAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name || !formData.identifier || !formData.password) {
      toast({
        variant: "destructive",
        title: "Lengkapi Formulir",
        description: "Nama Lengkap, Username/Identifier, dan Kata Sandi Awal wajib diisi.",
      })
      return
    }

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          identifier: formData.identifier,
          password: formData.password,
          nip: formData.nip,
          email: formData.email,
          phone: formData.phone,
          role: formData.role,
          department: formData.department,
          active: formData.active,
        }),
      })
      const data = await res.json()
      if (data.success) {
        setIsAddOpen(false)
        toast({
          title: "Akun Pegawai Dibuat",
          description: `Akun untuk "${formData.name}" telah berhasil didaftarkan.`,
        })
        await fetchUsers()
      } else {
        toast({ variant: "destructive", title: "Gagal membuat akun", description: data.error || "Terjadi kesalahan." })
      }
    } catch {
      toast({ variant: "destructive", title: "Gagal membuat akun", description: "Tidak dapat terhubung ke server." })
    }
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingUser) return

    try {
      const res = await fetch(`/api/admin/users/${editingUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          identifier: formData.identifier,
          nip: formData.nip,
          email: formData.email,
          phone: formData.phone,
          role: formData.role,
          department: formData.department,
        }),
      })
      const data = await res.json()
      if (data.success) {
        setEditingUser(null)
        toast({
          title: "Data Pegawai Diperbarui",
          description: `Perubahan profil untuk "${formData.name}" telah disimpan.`,
        })
        await fetchUsers()
      } else {
        toast({ variant: "destructive", title: "Gagal memperbarui data", description: data.error || "Terjadi kesalahan." })
      }
    } catch {
      toast({ variant: "destructive", title: "Gagal memperbarui data", description: "Tidak dapat terhubung ke server." })
    }
  }

  const handleToggleStatus = async (id: string, currentActive: boolean) => {
    // Optimistic update
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, active: !currentActive } : u)))
    try {
      const res = await fetch(`/api/admin/users/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !currentActive }),
      })
      const data = await res.json()
      if (data.success) {
        toast({
          title: !currentActive ? "Akun Pegawai Diaktifkan" : "Akun Pegawai Dinonaktifkan",
          description: `Status akses pegawai telah diubah menjadi ${!currentActive ? "Aktif" : "Nonaktif"}.`,
        })
      } else {
        // Revert on error
        setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, active: currentActive } : u)))
        toast({ variant: "destructive", title: "Gagal mengubah status", description: data.error || "Terjadi kesalahan." })
        await fetchUsers()
      }
    } catch {
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, active: currentActive } : u)))
      toast({ variant: "destructive", title: "Gagal mengubah status", description: "Tidak dapat terhubung ke server." })
      await fetchUsers()
    }
  }

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!resetPassUser) return

    try {
      const res = await fetch(`/api/admin/users/${resetPassUser.id}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      })
      const data = await res.json()
      if (data.success) {
        toast({
          title: "Kata Sandi Direset",
          description: `Kata sandi baru untuk akun "${resetPassUser.name}" telah berhasil diperbarui.`,
        })
        setResetPassUser(null)
        setNewPassword("")
      } else {
        toast({ variant: "destructive", title: "Gagal reset kata sandi", description: data.error || "Terjadi kesalahan." })
      }
    } catch {
      toast({ variant: "destructive", title: "Gagal reset kata sandi", description: "Tidak dapat terhubung ke server." })
    }
  }

  const filteredUsers = users.filter((u) => {
    const matchSearch =
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.nip.includes(searchQuery) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.department.toLowerCase().includes(searchQuery.toLowerCase())

    const matchRole = roleFilter === "all" || u.role === roleFilter
    const matchStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && u.active) ||
      (statusFilter === "inactive" && !u.active)

    return matchSearch && matchRole && matchStatus
  })

  const formatLastLogin = (lastLogin: string | null) => {
    if (!lastLogin) return "Belum pernah login"
    return new Date(lastLogin).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <AdminSidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <AdminHeader
          title="Manajemen Pengguna & Pegawai"
          description="Pengelolaan akun aparatur kelurahan, penentuan hak akses peran kearsipan, dan kontrol status pegawai."
          badgeText="User Control"
          actions={
            <Button
              onClick={handleOpenAdd}
              className="h-9 text-xs sm:text-sm bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm rounded-xl gap-1.5"
            >
              <UserPlus className="w-4 h-4" />
              + Tambah Pegawai Baru
            </Button>
          }
        />

        {/* Filter & Search Bar */}
        <Card className="border border-border/80 shadow-xs bg-card mb-5">
          <CardContent className="p-3 sm:p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari berdasarkan nama, NIP, email dinas, atau seksi..."
                className="pl-9 pr-4 h-9 bg-background border-border rounded-xl text-xs sm:text-sm"
              />
            </div>

            <div className="flex items-center gap-2">
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger className="h-9 text-xs rounded-xl bg-background border-border min-w-[160px]">
                  <SelectValue placeholder="Semua Peran / Role" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="all">Semua Peran</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="asn">ASN</SelectItem>
                </SelectContent>
              </Select>

              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 text-xs rounded-xl bg-background border-border w-[130px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="all">Semua Status</SelectItem>
                  <SelectItem value="active">Aktif ({users.filter((u) => u.active).length})</SelectItem>
                  <SelectItem value="inactive">Nonaktif ({users.filter((u) => !u.active).length})</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Users Table */}
        <Card className="border border-border/80 shadow-xs bg-card">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-8 text-center text-xs text-muted-foreground">Memuat data...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted/60 text-muted-foreground border-b border-border">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Pegawai & NIP</th>
                      <th className="px-3 py-3 font-semibold">Peran / Role</th>
                      <th className="px-3 py-3 font-semibold">Seksi / Unit Kerja</th>
                      <th className="px-3 py-3 font-semibold">Kontak Dinas</th>
                      <th className="px-3 py-3 font-semibold">Terakhir Aktif</th>
                      <th className="px-3 py-3 font-semibold">Status Akun</th>
                      <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {filteredUsers.map((user) => (
                      <tr key={user.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold text-xs shrink-0">
                              {user.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-semibold text-foreground text-xs">{user.name}</div>
                              <div className="text-[11px] font-mono text-muted-foreground mt-0.5">
                                NIP: {user.nip}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          {user.role === "admin" && (
                            <Badge className="bg-purple-500/10 text-purple-700 border-purple-500/30 text-[10px]">
                              Admin
                            </Badge>
                          )}
                          {user.role === "asn" && (
                            <Badge className="bg-blue-500/10 text-blue-700 border-blue-500/30 text-[10px]">
                              ASN
                            </Badge>
                          )}
                        </td>
                        <td className="px-3 py-3 text-muted-foreground font-medium">
                          {user.department}
                        </td>
                        <td className="px-3 py-3">
                          <div className="text-foreground text-[11px]">{user.email}</div>
                          <div className="text-[10px] text-muted-foreground font-mono">{user.phone}</div>
                        </td>
                        <td className="px-3 py-3 text-muted-foreground whitespace-nowrap text-[11px]">
                          {formatLastLogin(user.lastLogin)}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={user.active}
                              onCheckedChange={() => handleToggleStatus(user.id, user.active)}
                              className="scale-75"
                            />
                            <span
                              className={`text-[11px] font-medium ${
                                user.active ? "text-emerald-600" : "text-muted-foreground"
                              }`}
                            >
                              {user.active ? "Aktif" : "Nonaktif"}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="w-7 h-7 hover:bg-secondary rounded-lg"
                              title="Reset Kata Sandi"
                              onClick={() => {
                                setResetPassUser(user)
                                setNewPassword("")
                              }}
                            >
                              <KeyRound className="w-3.5 h-3.5 text-muted-foreground" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="w-7 h-7 hover:bg-primary/10 rounded-lg text-primary"
                              title="Edit Data Pegawai"
                              onClick={() => handleOpenEdit(user)}
                            >
                              <Edit className="w-3.5 h-3.5" />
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

        {/* Modal: Add or Edit User */}
        <Dialog
          open={isAddOpen || !!editingUser}
          onOpenChange={(open) => {
            if (!open) {
              setIsAddOpen(false)
              setEditingUser(null)
            }
          }}
        >
          <DialogContent className="sm:max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <Users className="w-4 h-4 text-primary" />
                {editingUser ? "Edit Profil & Peran Pegawai" : "Tambah Akun Pegawai Baru"}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Tentukan NIP, jabatan, hak akses modul kearsipan, dan kontak dinas.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={editingUser ? handleSaveEdit : handleSaveAdd} className="space-y-3.5 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Nama Lengkap & Gelar</Label>
                  <Input
                    required
                    placeholder="Contoh: Siti Rahmawati, A.Md"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="text-xs h-9 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">NIP (Nomor Induk Pegawai)</Label>
                  <Input
                    placeholder="1992..."
                    value={formData.nip}
                    onChange={(e) => setFormData({ ...formData, nip: e.target.value })}
                    className="text-xs h-9 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Username / Identifier Login</Label>
                  <Input
                    required
                    placeholder="Contoh: siti.rahmawati"
                    value={formData.identifier}
                    onChange={(e) => setFormData({ ...formData, identifier: e.target.value })}
                    className="text-xs h-9 rounded-xl"
                  />
                </div>
                {!editingUser && (
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Kata Sandi Awal</Label>
                    <Input
                      required
                      type="password"
                      placeholder="Minimal 8 karakter"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      className="text-xs h-9 rounded-xl"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Email Dinas / Akun</Label>
                  <Input
                    type="email"
                    placeholder="nama@durentiga.kelurahan.id"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="text-xs h-9 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Nomor WhatsApp / Telepon</Label>
                  <Input
                    placeholder="0812-..."
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="text-xs h-9 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Peran / Hak Akses (Role)</Label>
                  <Select
                    value={formData.role}
                    onValueChange={(val: "admin" | "asn") => setFormData({ ...formData, role: val })}
                  >
                    <SelectTrigger className="h-9 text-xs rounded-xl">
                      <SelectValue placeholder="Pilih Role" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="admin">Admin (Akses Penuh)</SelectItem>
                      <SelectItem value="asn">ASN (Aparatur Sipil Negara)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Seksi / Unit Kerja</Label>
                  <Input
                    placeholder="Contoh: Loket Pelayanan Terpadu"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="text-xs h-9 rounded-xl"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border">
                <div>
                  <span className="text-xs font-semibold text-foreground block">Status Keaktifan Akun</span>
                  <span className="text-[11px] text-muted-foreground">
                    Jika nonaktif, pegawai tidak dapat login ke dalam sistem kearsipan.
                  </span>
                </div>
                <Switch
                  checked={formData.active}
                  onCheckedChange={(checked) => setFormData({ ...formData, active: checked })}
                />
              </div>

              <DialogFooter className="pt-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setIsAddOpen(false)
                    setEditingUser(null)
                  }}
                  className="rounded-xl text-xs"
                >
                  Batal
                </Button>
                <Button type="submit" size="sm" className="bg-primary text-primary-foreground rounded-xl text-xs gap-1.5">
                  <Save className="w-3.5 h-3.5" />
                  {editingUser ? "Simpan Perubahan Akun" : "Daftarkan Pegawai"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Modal: Reset Password */}
        <Dialog open={!!resetPassUser} onOpenChange={(open) => !open && setResetPassUser(null)}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-primary" />
                Reset Kata Sandi Pegawai
              </DialogTitle>
              <DialogDescription className="text-xs">
                Buat kata sandi sementara baru untuk aparatur kelurahan.
              </DialogDescription>
            </DialogHeader>

            {resetPassUser && (
              <form onSubmit={handleConfirmResetPassword} className="space-y-3.5 pt-2 text-xs">
                <div className="p-3 bg-muted/40 rounded-xl border border-border">
                  <p className="font-bold text-foreground">{resetPassUser.name}</p>
                  <p className="text-[11px] text-muted-foreground font-mono">
                    NIP: {resetPassUser.nip} • {resetPassUser.email}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Kata Sandi Baru Sementara</Label>
                  <Input
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="text-xs h-9 rounded-xl font-mono"
                  />
                  <span className="text-[10px] text-muted-foreground">
                    Pegawai akan diminta mengganti kata sandi saat login pertama kali.
                  </span>
                </div>

                <DialogFooter className="pt-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setResetPassUser(null)}
                    className="rounded-xl text-xs"
                  >
                    Batal
                  </Button>
                  <Button type="submit" size="sm" className="bg-primary text-primary-foreground rounded-xl text-xs gap-1.5">
                    <KeyRound className="w-3.5 h-3.5" />
                    Reset & Kirim Notifikasi
                  </Button>
                </DialogFooter>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </main>
    </div>
  )
}

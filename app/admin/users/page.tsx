"use client"

import { useState } from "react"
import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { AdminHeader } from "@/components/admin/admin-header"
import {
  Users,
  UserPlus,
  Edit,
  ShieldCheck,
  Search,
  CheckCircle2,
  XCircle,
  KeyRound,
  Mail,
  Phone,
  Building,
  Save,
  Lock,
  UserCheck,
  UserX,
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
import { Switch } from "@/components/ui/switch"
import { MOCK_ADMIN_USERS, type AdminUser } from "@/lib/mock-data"
import { useToast } from "@/hooks/use-toast"

export default function AdminUsersPage() {
  const { toast } = useToast()
  const [users, setUsers] = useState<AdminUser[]>(MOCK_ADMIN_USERS)
  const [searchQuery, setSearchQuery] = useState("")
  const [roleFilter, setRoleFilter] = useState<string>("all")
  const [statusFilter, setStatusFilter] = useState<string>("all")

  // Modals state
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null)
  const [resetPassUser, setResetPassUser] = useState<AdminUser | null>(null)
  const [newPassword, setNewPassword] = useState("")

  // Form State
  const [formData, setFormData] = useState({
    nip: "",
    name: "",
    email: "",
    phone: "",
    role: "Petugas Pelayanan" as AdminUser["role"],
    department: "Loket Pelayanan Terpadu (PATEN)",
    status: "active" as "active" | "inactive",
  })

  const handleOpenAdd = () => {
    setFormData({
      nip: "",
      name: "",
      email: "",
      phone: "",
      role: "Petugas Pelayanan",
      department: "Loket Pelayanan Terpadu (PATEN)",
      status: "active",
    })
    setIsAddOpen(true)
  }

  const handleOpenEdit = (user: AdminUser) => {
    setEditingUser(user)
    setFormData({
      nip: user.nip,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      department: user.department,
      status: user.status,
    })
  }

  const handleSaveAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name || !formData.email) {
      toast({
        variant: "destructive",
        title: "Lengkapi Formulir",
        description: "Nama Lengkap dan Email dinas pegawai wajib diisi.",
      })
      return
    }

    const newUser: AdminUser = {
      id: `USR-${Date.now().toString().slice(-3)}`,
      nip: formData.nip || "199501012020011001",
      name: formData.name,
      email: formData.email,
      phone: formData.phone || "0812-0000-0000",
      role: formData.role,
      department: formData.department,
      status: formData.status,
      lastLogin: "Belum pernah login",
    }

    setUsers((prev) => [newUser, ...prev])
    setIsAddOpen(false)
    toast({
      title: "Akun Pegawai Dibuat",
      description: `Akun untuk "${formData.name}" sebagai ${formData.role} telah berhasil didaftarkan.`,
    })
  }

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingUser) return

    setUsers((prev) =>
      prev.map((u) =>
        u.id === editingUser.id
          ? {
              ...u,
              nip: formData.nip,
              name: formData.name,
              email: formData.email,
              phone: formData.phone,
              role: formData.role,
              department: formData.department,
              status: formData.status,
            }
          : u
      )
    )

    setEditingUser(null)
    toast({
      title: "Data Pegawai Diperbarui",
      description: `Perubahan profil dan hak akses untuk "${formData.name}" telah disimpan.`,
    })
  }

  const handleToggleStatus = (id: string, currentStatus: "active" | "inactive") => {
    const nextStatus = currentStatus === "active" ? "inactive" : "active"
    setUsers((prev) =>
      prev.map((u) => (u.id === id ? { ...u, status: nextStatus } : u))
    )
    toast({
      title: nextStatus === "active" ? "Akun Pegawai Diaktifkan" : "Akun Pegawai Dinonaktifkan",
      description: `Status akses pegawai telah diubah menjadi ${nextStatus === "active" ? "Aktif" : "Nonaktif"}.`,
    })
  }

  const handleConfirmResetPassword = (e: React.FormEvent) => {
    e.preventDefault()
    if (!resetPassUser) return

    toast({
      title: "Kata Sandi Direset",
      description: `Kata sandi baru untuk akun "${resetPassUser.name}" telah berhasil diperbarui dan instruksi dikirim ke ${resetPassUser.email}.`,
    })
    setResetPassUser(null)
    setNewPassword("")
  }

  const filteredUsers = users.filter((u) => {
    const matchSearch =
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.nip.includes(searchQuery) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.department.toLowerCase().includes(searchQuery.toLowerCase())

    const matchRole = roleFilter === "all" || u.role === roleFilter
    const matchStatus = statusFilter === "all" || u.status === statusFilter

    return matchSearch && matchRole && matchStatus
  })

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
                  <SelectItem value="Administrator">Administrator</SelectItem>
                  <SelectItem value="Petugas Pelayanan">Petugas Pelayanan</SelectItem>
                  <SelectItem value="Arsiparis Kelurahan">Arsiparis Kelurahan</SelectItem>
                  <SelectItem value="Kasi Pemerintahan">Kasi Pemerintahan</SelectItem>
                  <SelectItem value="Lurah / Seklur">Lurah / Seklur</SelectItem>
                </SelectContent>
              </Select>

              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 text-xs rounded-xl bg-background border-border w-[130px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="all">Semua Status</SelectItem>
                  <SelectItem value="active">Aktif ({users.filter((u) => u.status === "active").length})</SelectItem>
                  <SelectItem value="inactive">Nonaktif ({users.filter((u) => u.status === "inactive").length})</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Users Table */}
        <Card className="border border-border/80 shadow-xs bg-card">
          <CardContent className="p-0">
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
                        {user.role === "Administrator" && (
                          <Badge className="bg-purple-500/10 text-purple-700 border-purple-500/30 text-[10px]">
                            Administrator
                          </Badge>
                        )}
                        {user.role === "Petugas Pelayanan" && (
                          <Badge className="bg-blue-500/10 text-blue-700 border-blue-500/30 text-[10px]">
                            Petugas Pelayanan
                          </Badge>
                        )}
                        {user.role === "Arsiparis Kelurahan" && (
                          <Badge className="bg-emerald-500/10 text-emerald-700 border-emerald-500/30 text-[10px]">
                            Arsiparis Kelurahan
                          </Badge>
                        )}
                        {user.role === "Kasi Pemerintahan" && (
                          <Badge className="bg-amber-500/10 text-amber-700 border-amber-500/30 text-[10px]">
                            Kasi Pemerintahan
                          </Badge>
                        )}
                        {user.role === "Lurah / Seklur" && (
                          <Badge className="bg-rose-500/10 text-rose-700 border-rose-500/30 text-[10px]">
                            Lurah / Seklur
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
                        {user.lastLogin}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={user.status === "active"}
                            onCheckedChange={() => handleToggleStatus(user.id, user.status)}
                            className="scale-75"
                          />
                          <span
                            className={`text-[11px] font-medium ${
                              user.status === "active" ? "text-emerald-600" : "text-muted-foreground"
                            }`}
                          >
                            {user.status === "active" ? "Aktif" : "Nonaktif"}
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
                              setNewPassword("Sukajadi2026!")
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
                  <Label className="text-xs font-semibold">Email Dinas / Akun</Label>
                  <Input
                    required
                    type="email"
                    placeholder="nama@sukajadi.kelurahan.id"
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
                    onValueChange={(val: AdminUser["role"]) => setFormData({ ...formData, role: val })}
                  >
                    <SelectTrigger className="h-9 text-xs rounded-xl">
                      <SelectValue placeholder="Pilih Role" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="Administrator">Administrator (Akses Penuh)</SelectItem>
                      <SelectItem value="Petugas Pelayanan">Petugas Pelayanan (Loket)</SelectItem>
                      <SelectItem value="Arsiparis Kelurahan">Arsiparis Kelurahan (Kelola Berkas)</SelectItem>
                      <SelectItem value="Kasi Pemerintahan">Kasi Pemerintahan (Verifikasi)</SelectItem>
                      <SelectItem value="Lurah / Seklur">Lurah / Seklur (Validasi & TTE)</SelectItem>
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
                  checked={formData.status === "active"}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, status: checked ? "active" : "inactive" })
                  }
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

"use client"

import { useState, useEffect } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import {
  UserCircle,
  KeyRound,
  ShieldCheck,
  CheckCircle2,
  Camera,
} from "lucide-react"

interface UserProfile {
  id: string
  name: string
  nip: string
  role: string
  department: string
  email: string
  phone: string
}

export function ProfileContent() {
  const { toast } = useToast()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const [profileForm, setProfileForm] = useState({
    name: "",
    nip: "",
    department: "",
    email: "",
    phone: "",
  })

  const [passwordForm, setPasswordForm] = useState({
    current: "",
    newPass: "",
    confirmPass: "",
  })

  const [savedSuccess, setSavedSuccess] = useState(false)
  const [savedError, setSavedError] = useState<string | null>(null)
  const [passwordSuccess, setPasswordSuccess] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          const u = data.user
          setProfile(u)
          setProfileForm({
            name: u.name || "",
            nip: u.nip || "",
            department: u.department || "",
            email: u.email || "",
            phone: u.phone || "",
          })
        } else {
          toast({ variant: "destructive", title: "Gagal memuat profil", description: data.error || "Terjadi kesalahan." })
        }
      })
      .catch(() => {
        toast({ variant: "destructive", title: "Gagal memuat profil", description: "Tidak dapat terhubung ke server." })
      })
      .finally(() => setIsLoading(false))
  }, [])

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavedError(null)
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profileForm.name,
          nip: profileForm.nip,
          email: profileForm.email,
          phone: profileForm.phone,
          department: profileForm.department,
        }),
      })
      const data = await res.json()
      if (data.success) {
        setProfile((prev) => (prev ? { ...prev, ...profileForm } : prev))
        setSavedSuccess(true)
        setTimeout(() => setSavedSuccess(false), 3000)
      } else {
        setSavedError(data.error || "Terjadi kesalahan.")
      }
    } catch {
      setSavedError("Tidak dapat terhubung ke server.")
    }
  }

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordError(null)
    if (passwordForm.newPass !== passwordForm.confirmPass) {
      setPasswordError("Kata sandi baru dan konfirmasi tidak cocok.")
      return
    }
    try {
      const res = await fetch("/api/profile/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: passwordForm.current,
          newPassword: passwordForm.newPass,
        }),
      })
      const data = await res.json()
      if (data.success) {
        setPasswordSuccess(true)
        setPasswordForm({ current: "", newPass: "", confirmPass: "" })
        setTimeout(() => setPasswordSuccess(false), 3000)
      } else {
        setPasswordError(data.error || "Terjadi kesalahan.")
      }
    } catch {
      setPasswordError("Tidak dapat terhubung ke server.")
    }
  }

  const displayRole = profile?.role === "admin" ? "Admin" : "ASN"
  const nameInitials = profile?.name?.slice(0, 2).toUpperCase() ?? "?"

  return (
    <div className="space-y-6 w-full">
      {/* Profile Header Banner */}
      <Card className="p-5 rounded-md border border-border bg-card shadow-2xs">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
          <div className="relative group">
            <Avatar className="w-16 h-16 rounded-md border border-border shadow-xs">
              <AvatarFallback className="bg-primary/10 text-primary text-lg font-bold rounded-md">{nameInitials}</AvatarFallback>
            </Avatar>
            <div className="absolute bottom-0 right-0 p-1 rounded bg-primary text-primary-foreground shadow-xs cursor-pointer">
              <Camera className="w-3 h-3" />
            </div>
          </div>

          <div className="text-center sm:text-left flex-1 space-y-1">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                {isLoading ? "Memuat..." : profile?.name}
              </h2>
              <Badge variant="outline" className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 text-[11px] font-mono w-fit mx-auto sm:mx-0">
                <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                Petugas Terverifikasi
              </Badge>
            </div>
            <p className="text-xs font-mono text-muted-foreground">NIP: {profile?.nip ?? "-"}</p>
            <p className="text-xs text-foreground font-medium">
              {displayRole}{profile?.department ? ` • ${profile.department}` : ""}
            </p>
          </div>
        </div>
      </Card>

      {/* Tabs for Edit Profile and Change Password */}
      <Tabs defaultValue="profile" className="w-full">
        <TabsList className="grid grid-cols-2 h-9 rounded-md bg-muted p-0.5 max-w-xs">
          <TabsTrigger value="profile" className="rounded text-xs font-medium gap-1.5">
            <UserCircle className="w-3.5 h-3.5" />
            Edit Profil
          </TabsTrigger>
          <TabsTrigger value="security" className="rounded text-xs font-medium gap-1.5">
            <KeyRound className="w-3.5 h-3.5" />
            Ubah Password
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: EDIT PROFILE */}
        <TabsContent value="profile" className="mt-3">
          <Card className="p-5 rounded-md border border-border bg-card shadow-2xs">
            <div className="mb-4 pb-3 border-b border-border">
              <h3 className="text-sm font-semibold text-foreground">Informasi Akun Pegawai</h3>
              <p className="text-xs text-muted-foreground">Perbarui data identitas dan kontak kedinasan Anda.</p>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Nama Lengkap &amp; Gelar</Label>
                  <Input
                    value={profileForm.name}
                    onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                    className="rounded-md text-xs sm:text-sm"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">NIP (Nomor Induk Pegawai)</Label>
                  <Input
                    value={profileForm.nip}
                    onChange={(e) => setProfileForm({ ...profileForm, nip: e.target.value })}
                    className="rounded-md font-mono text-xs sm:text-sm"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Seksi / Unit Kerja</Label>
                  <Input
                    value={profileForm.department}
                    onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })}
                    className="rounded-md text-xs sm:text-sm"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Email Dinas Resmi</Label>
                  <Input
                    type="email"
                    value={profileForm.email}
                    onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                    className="rounded-md text-xs sm:text-sm"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Nomor WhatsApp / Telepon</Label>
                  <Input
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    className="rounded-md text-xs sm:text-sm"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-border">
                {savedSuccess ? (
                  <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />
                    Perubahan profil berhasil disimpan!
                  </span>
                ) : savedError ? (
                  <span className="text-xs text-destructive font-medium">{savedError}</span>
                ) : (
                  <span className="text-xs text-muted-foreground font-mono text-[11px]">Data disinkronisasi ke server kelurahan</span>
                )}

                <Button type="submit" className="rounded-md bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-medium px-4 h-9 shadow-xs">
                  Simpan Perubahan
                </Button>
              </div>
            </form>
          </Card>
        </TabsContent>

        {/* TAB 2: UBAH PASSWORD */}
        <TabsContent value="security" className="mt-3">
          <Card className="p-5 rounded-md border border-border bg-card shadow-2xs">
            <div className="mb-4 pb-3 border-b border-border">
              <h3 className="text-sm font-semibold text-foreground">Keamanan &amp; Kata Sandi</h3>
              <p className="text-xs text-muted-foreground">Pastikan kata sandi Anda kuat untuk menjaga kerahasiaan arsip warga.</p>
            </div>

            <form onSubmit={handleSavePassword} className="space-y-3.5 max-w-md">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Kata Sandi Saat Ini</Label>
                <Input
                  type="password"
                  value={passwordForm.current}
                  onChange={(e) => setPasswordForm({ ...passwordForm, current: e.target.value })}
                  placeholder="••••••••"
                  className="rounded-md text-xs sm:text-sm"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Kata Sandi Baru</Label>
                <Input
                  type="password"
                  value={passwordForm.newPass}
                  onChange={(e) => setPasswordForm({ ...passwordForm, newPass: e.target.value })}
                  placeholder="Minimal 8 karakter"
                  className="rounded-md text-xs sm:text-sm"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Konfirmasi Kata Sandi Baru</Label>
                <Input
                  type="password"
                  value={passwordForm.confirmPass}
                  onChange={(e) => setPasswordForm({ ...passwordForm, confirmPass: e.target.value })}
                  placeholder="Ulangi kata sandi baru"
                  className="rounded-xl text-xs sm:text-sm"
                  required
                />
              </div>

              <div className="pt-2">
                {passwordSuccess && (
                  <p className="text-xs text-emerald-600 font-semibold flex items-center gap-1 mb-3">
                    <CheckCircle2 className="w-4 h-4" />
                    Kata sandi berhasil diperbarui!
                  </p>
                )}
                {passwordError && (
                  <p className="text-xs text-destructive font-semibold mb-3">{passwordError}</p>
                )}

                <Button type="submit" className="rounded-md bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-medium h-9 px-4 shadow-xs">
                  Perbarui Kata Sandi
                </Button>
              </div>
            </form>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import {
  Landmark,
  Lock,
  Mail,
  Eye,
  EyeOff,
  Sparkles,
  ShieldCheck,
  FileCheck2,
  ScanLine,
  ArrowRight,
  HelpCircle,
  CheckCircle2,
} from "lucide-react"
import Link from "next/link"

export default function LoginPage() {
  const router = useRouter()
  const [showPassword, setShowPassword] = useState(false)
  const [nipOrEmail, setNipOrEmail] = useState("admin")
  const [password, setPassword] = useState("")
  const [rememberMe, setRememberMe] = useState(true)
  const [isLoading, setIsLoading] = useState(false)

  const [error, setError] = useState("")

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ identifier: nipOrEmail, password, rememberMe }) })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error ?? "Login gagal.")
      router.push(data.user.role === "admin" ? "/admin" : "/")
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login gagal.")
    } finally { setIsLoading(false) }
  }

  const fillDemoAccount = (nip: string, pass: string) => {
    setNipOrEmail(nip)
    setPassword(pass)
    setError("")
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background p-4 sm:p-6 lg:p-8">
      {/* Container Box with 2-Column Split on Large Screens */}
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl border border-border/80 shadow-2xl overflow-hidden bg-card">
        {/* LEFT COLUMN: BRANDING & SYSTEM INFO (5 Cols on desktop) */}
        <div className="lg:col-span-5 bg-gradient-to-br from-primary/95 via-primary to-emerald-900 p-6 sm:p-8 lg:p-10 text-primary-foreground flex flex-col justify-between relative overflow-hidden">
          {/* Subtle background decorative shapes */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-black/10 rounded-full blur-2xl pointer-events-none" />

          {/* Top Brand Header */}
          <div className="relative z-10 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center text-white shadow-inner border border-white/20">
                <Landmark className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-white leading-tight">
                  E-Arsip Kelurahan
                </h1>
                <p className="text-xs text-white/80 font-medium">
                  Kel. Sukajadi Kota Bandung
                </p>
              </div>
            </div>

            <div className="pt-2">
              <Badge className="bg-white/15 hover:bg-white/20 text-white border border-white/25 text-[11px] font-semibold gap-1.5 py-1 px-3">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-200" />
                Portal Khusus Pegawai & Petugas
              </Badge>
            </div>
          </div>

          {/* Middle Feature Highlights */}
          <div className="relative z-10 my-8 space-y-4">
            <div className="flex items-start gap-3 bg-white/10 backdrop-blur-sm p-3.5 rounded-2xl border border-white/15">
              <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0 mt-0.5">
                <ScanLine className="w-4 h-4 text-white" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white">Ekstraksi OCR & AI Cerdas</h4>
                <p className="text-[11px] text-white/80 leading-relaxed mt-0.5">
                  Pemindaian otomatis nomor surat, nama warga, dan metadata naskah dinas.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 bg-white/10 backdrop-blur-sm p-3.5 rounded-2xl border border-white/15">
              <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0 mt-0.5">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white">Pencarian Semantik Cepat</h4>
                <p className="text-[11px] text-white/80 leading-relaxed mt-0.5">
                  Temukan berkas arsip seketika dengan pencarian bahasa percakapan.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 bg-white/10 backdrop-blur-sm p-3.5 rounded-2xl border border-white/15">
              <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0 mt-0.5">
                <FileCheck2 className="w-4 h-4 text-white" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white">Audit Trail & Riwayat Versi</h4>
                <p className="text-[11px] text-white/80 leading-relaxed mt-0.5">
                  Pencatatan riwayat perubahan dan validasi digital berkas secara terpusat.
                </p>
              </div>
            </div>
          </div>

          {/* Bottom Security Note */}
          <div className="relative z-10 pt-4 border-t border-white/20 text-[11px] text-white/70 flex items-center justify-between">
            <span>Standar Keamanan Arsip Nasional RI</span>
            <span className="font-mono">v2.4.0</span>
          </div>
        </div>

        {/* RIGHT COLUMN: LOGIN FORM (7 Cols on desktop) */}
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-12 flex flex-col justify-between bg-card">
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-foreground tracking-tight">
                Selamat Datang di E-Arsip
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                Silakan masuk menggunakan NIP atau email dinas yang telah didaftarkan oleh administrator.
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              {/* Input NIP / Email */}
              <div className="space-y-1.5">
                <Label htmlFor="nip" className="text-xs font-semibold text-foreground">
                  NIP / Email Kedinasan
                </Label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <Input
                    id="nip"
                    type="text"
                    value={nipOrEmail}
                    onChange={(e) => setNipOrEmail(e.target.value)}
                    placeholder="Contoh: 19880415 201101 1 003"
                    className="pl-10 h-11 rounded-xl text-xs sm:text-sm bg-background border-border"
                    required
                  />
                </div>
              </div>

              {/* Input Password */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" className="text-xs font-semibold text-foreground">
                    Kata Sandi
                  </Label>
                  <span className="text-[11px] text-primary hover:underline cursor-pointer">
                    Lupa kata sandi?
                  </span>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi Anda"
                    className="pl-10 pr-10 h-11 rounded-xl text-xs sm:text-sm bg-background border-border"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
                    title={showPassword ? "Sembunyikan" : "Tampilkan"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Remember Me */}
              <div className="flex items-center space-x-2 pt-1">
                <Checkbox
                  id="remember"
                  checked={rememberMe}
                  onCheckedChange={(checked) => setRememberMe(checked as boolean)}
                  className="rounded-md data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                />
                <Label htmlFor="remember" className="text-xs text-muted-foreground cursor-pointer font-normal">
                  Ingat sesi login saya di komputer kantor ini
                </Label>
              </div>

              {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>}

              {/* Submit Button */}
              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs sm:text-sm shadow-md hover:shadow-lg hover:shadow-primary/20 transition-all duration-300 gap-2 mt-2"
              >
                {isLoading ? (
                  <span>Memverifikasi Akun...</span>
                ) : (
                  <>
                    <span>Masuk ke Dashboard E-Arsip</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </form>

            {/* Quick Demo Selector for Prototype */}
            <div className="pt-4 border-t border-border/70 space-y-2">
              <p className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5 text-primary" />
                Pilih Akun Cepat untuk Uji Coba Prototype:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemoAccount("admin", "admin123")}
                  className="p-2.5 rounded-xl border border-border/80 hover:border-primary/50 bg-muted/40 hover:bg-secondary text-left transition-colors flex items-center justify-between group"
                >
                  <div>
                    <p className="text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                      Budi Santoso (Admin)
                    </p>
                    <p className="text-[10px] text-muted-foreground">Administrator Sistem</p>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>

                <button
                  type="button"
                  onClick={() => fillDemoAccount("staff", "staff123")}
                  className="p-2.5 rounded-xl border border-border/80 hover:border-primary/50 bg-muted/40 hover:bg-secondary text-left transition-colors flex items-center justify-between group"
                >
                  <div>
                    <p className="text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                      Siti Rahmawati (Staff)
                    </p>
                    <p className="text-[10px] text-muted-foreground">Staf Pelayanan & Arsip</p>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
              </div>
            </div>
          </div>

          {/* Footer note */}
          <div className="pt-6 mt-6 border-t border-border/60 text-center sm:text-left text-[11px] text-muted-foreground flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>© 2025 Kelurahan Sukajadi, Kota Bandung.</span>
            <span className="text-[10px] bg-muted px-2 py-0.5 rounded">Akses Jaringan Tertutup (Intranet)</span>
          </div>
        </div>
      </div>
    </div>
  )
}

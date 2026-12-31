"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { getPostLoginRedirect } from "@/lib/role-navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Landmark,
  Lock,
  Mail,
  Eye,
  EyeOff,
  ShieldCheck,
  FileCheck2,
  ScanLine,
  ArrowRight,
  Sparkles,
} from "lucide-react"

export default function LoginPage() {
  const router = useRouter()
  const [showPassword, setShowPassword] = useState(false)
  const [nipOrEmail, setNipOrEmail] = useState("admin")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: nipOrEmail, password }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error ?? "Login gagal.")
      router.push(getPostLoginRedirect(data.user?.role))
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login gagal.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background p-4 sm:p-6 lg:p-8">
      {/* Container Box */}
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-lg border border-border shadow-xs overflow-hidden bg-card">
        {/* LEFT COLUMN: BRANDING & SYSTEM INFO */}
        <div className="lg:col-span-5 bg-slate-900 text-slate-100 p-6 sm:p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-emerald-600 flex items-center justify-center text-white shrink-0 shadow-xs">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base font-semibold tracking-tight text-white leading-tight">
                  E-Arsip Kelurahan
                </h1>
                <p className="text-xs text-slate-400 font-medium">
                  Kelurahan Duren Tiga, Jakarta Selatan
                </p>
              </div>
            </div>

            <div>
              <Badge variant="outline" className="bg-slate-800/80 text-emerald-400 border-slate-700 text-[11px] font-mono gap-1.5 py-0.5 px-2.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                Portal Khusus Pegawai ASN
              </Badge>
            </div>

            {/* Feature Highlights */}
            <div className="space-y-3.5 pt-2">
              <div className="flex items-start gap-3 text-xs">
                <div className="w-7 h-7 rounded bg-slate-800 border border-slate-700/80 flex items-center justify-center shrink-0 mt-0.5 text-emerald-400">
                  <ScanLine className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h4 className="font-medium text-slate-200">Ekstraksi OCR Otomatis</h4>
                  <p className="text-[11px] text-slate-400 leading-normal mt-0.5">
                    Konversi naskah dinas, formulir, dan surat ke teks digital berstruktur.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 text-xs">
                <div className="w-7 h-7 rounded bg-slate-800 border border-slate-700/80 flex items-center justify-center shrink-0 mt-0.5 text-emerald-400">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h4 className="font-medium text-slate-200">Pencarian Semantik Cerdas</h4>
                  <p className="text-[11px] text-slate-400 leading-normal mt-0.5">
                    Temukan berkas warga seketika melalui pencarian konteks bahasa alami.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 text-xs">
                <div className="w-7 h-7 rounded bg-slate-800 border border-slate-700/80 flex items-center justify-center shrink-0 mt-0.5 text-emerald-400">
                  <FileCheck2 className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h4 className="font-medium text-slate-200">Audit Trail Terenkripsi</h4>
                  <p className="text-[11px] text-slate-400 leading-normal mt-0.5">
                    Pencatatan lengkap akses dokumen untuk kepatuhan kearsipan publik.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Security Note */}
          <div className="pt-6 mt-6 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between font-mono">
            <span>Standar ANRI</span>
            <span>v2.4.0</span>
          </div>
        </div>

        {/* RIGHT COLUMN: LOGIN FORM */}
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between bg-card">
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-foreground tracking-tight">
                Masuk ke Sistem Kearsipan
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                Gunakan NIP, username, atau email dinas terdaftar untuk mengakses pangkalan data.
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              {/* Input NIP / Username */}
              <div className="space-y-1.5">
                <Label htmlFor="nip" className="text-xs font-medium text-foreground">
                  NIP / Username
                </Label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    id="nip"
                    type="text"
                    value={nipOrEmail}
                    onChange={(e) => setNipOrEmail(e.target.value)}
                    placeholder="Masukkan NIP atau username"
                    className="pl-9 h-10 rounded-md text-xs sm:text-sm bg-background border-border"
                    required
                  />
                </div>
              </div>

              {/* Input Password */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" className="text-xs font-medium text-foreground">
                    Kata Sandi
                  </Label>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="pl-9 pr-10 h-10 rounded-md text-xs sm:text-sm bg-background border-border"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
                    title={showPassword ? "Sembunyikan" : "Tampilkan"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <p role="alert" className="rounded-md bg-destructive/10 border border-destructive/20 px-3 py-2 text-xs text-destructive">
                  {error}
                </p>
              )}

              {/* Submit Button */}
              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-10 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 font-medium text-xs sm:text-sm shadow-xs transition-colors gap-2 mt-2"
              >
                {isLoading ? (
                  <span>Memverifikasi...</span>
                ) : (
                  <>
                    <span>Masuk ke Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </form>
          </div>

          {/* Footer note */}
          <div className="pt-6 mt-6 border-t border-border text-[11px] text-muted-foreground flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>Pemerintah Kelurahan Duren Tiga</span>
            <span className="font-mono text-[10px] bg-muted px-2 py-0.5 rounded border border-border">Jaringan Pelayanan Internal</span>
          </div>
        </div>
      </div>
    </div>
  )
}

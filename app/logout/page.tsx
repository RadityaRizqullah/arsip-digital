"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { LogOut } from "lucide-react"
import { Sidebar } from "@/components/dashboard/sidebar"
import { Header } from "@/components/dashboard/header"

export default function LogoutPage() {
  const router = useRouter()
  const [userName, setUserName] = useState<string | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          setUserName(data.user.name)
          setUserId(data.user.id)
        }
      })
      .catch(() => {})
  }, [])

  const handleLogout = async () => {
    setIsLoggingOut(true)
    try {
      await fetch("/api/auth/logout", { method: "POST" })
    } catch (_) {}
    // Clear all upload job localStorage keys for this user and the legacy unscoped key
    try {
      if (userId) localStorage.removeItem(`upload_active_job_id_${userId}`)
      localStorage.removeItem("upload_active_job_id")
    } catch {}
    router.push("/login")
  }

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <Header
          title="Konfirmasi Keluar"
          description="Pastikan seluruh draf metadata atau berkas yang sedang diproses telah disimpan."
        />

        <div className="flex items-center justify-center min-h-[calc(100vh-220px)]">
          <Card className="p-6 max-w-sm w-full text-center space-y-5 rounded-md border border-border bg-card shadow-2xs">
            <div className="flex justify-center">
              <div className="w-12 h-12 rounded-md bg-destructive/10 text-destructive flex items-center justify-center border border-destructive/20">
                <LogOut className="w-6 h-6" />
              </div>
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-foreground">Konfirmasi Keluar</h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Anda akan mengakhiri sesi kerja sebagai{" "}
                <strong className="text-foreground">{userName ?? "Pegawai"}</strong>. Seluruh sesi aman akan ditutup.
              </p>
            </div>
            <div className="flex gap-2.5 pt-1">
              <Button
                variant="outline"
                className="flex-1 rounded-md text-xs bg-card hover:bg-secondary h-9"
                onClick={() => router.back()}
              >
                Batal
              </Button>
              <Button
                className="flex-1 rounded-md bg-destructive text-destructive-foreground hover:bg-destructive/90 text-xs font-medium h-9"
                onClick={handleLogout}
                disabled={isLoggingOut}
              >
                {isLoggingOut ? "Keluar..." : "Ya, Keluar"}
              </Button>
            </div>
          </Card>
        </div>
      </main>
    </div>
  )
}

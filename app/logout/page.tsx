"use client"

import { useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { LogOut, ShieldAlert } from "lucide-react"
import { Sidebar } from "@/components/dashboard/sidebar"
import { Header } from "@/components/dashboard/header"

export default function LogoutPage() {
  const router = useRouter()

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
          <Card className="p-8 max-w-md w-full text-center space-y-6 rounded-3xl border border-border/80 shadow-lg">
            <div className="flex justify-center">
              <div className="w-16 h-16 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center ring-4 ring-destructive/10">
                <LogOut className="w-8 h-8" />
              </div>
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold text-foreground">Keluar dari E-Arsip?</h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Anda akan mengakhiri sesi kerja sebagai <strong>Budi Santoso, S.Sos</strong>. Pastikan tidak ada berkas scan yang belum selesai diunggah.
              </p>
            </div>
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                className="flex-1 rounded-xl text-xs bg-card hover:bg-secondary"
                onClick={() => router.back()}
              >
                Batal
              </Button>
              <Button
                className="flex-1 rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90 text-xs font-bold"
                onClick={() => router.push("/login")}
              >
                Ya, Keluar
              </Button>
            </div>
          </Card>
        </div>
      </main>
    </div>
  )
}

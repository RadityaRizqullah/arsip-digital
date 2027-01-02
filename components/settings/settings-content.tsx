"use client"

import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { useTheme } from "@/components/theme-provider"
import { useEffect, useState } from "react"
import { useToast } from "@/hooks/use-toast"
import { Moon, Sun, Bell, Monitor, CheckCircle2 } from "lucide-react"

export function SettingsContent() {
  const { theme, setTheme } = useTheme()
  const { toast } = useToast()
  // The server cannot read the stored theme, so show it only after hydration.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const isDark = mounted && theme === "dark"
  const [notifyVerify, setNotifyVerify] = useState(true)
  const [notifyOcr, setNotifyOcr] = useState(true)
  const [notifyDeletion, setNotifyDeletion] = useState(true)

  const handleSave = () => {
    toast({
      title: "Pengaturan Disimpan",
      description: "Preferensi tampilan dan notifikasi kearsipan berhasil diperbarui.",
    })
  }

  return (
    <div className="space-y-4 max-w-3xl">
      {/* Tampilan & Tema */}
      <Card className="p-5 rounded-md border border-border bg-card shadow-2xs">
        <div className="mb-4 pb-3 border-b border-border">
          <h3 className="font-semibold text-sm text-foreground flex items-center gap-2">
            <Monitor className="w-4 h-4 text-primary" />
            Preferensi Tampilan Antarmuka
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Atur tema warna kerja yang nyaman untuk pencahayaan ruangan kantor pelayanan.
          </p>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between py-2 border-b border-border/60">
            <div>
              <p className="font-medium text-xs text-foreground flex items-center gap-1.5">
                {isDark ? <Moon className="w-3.5 h-3.5 text-primary" /> : <Sun className="w-3.5 h-3.5 text-primary" />}
                Mode Gelap (Dark Mode)
              </p>
              <p className="text-[11px] text-muted-foreground">
                Mengurangi silau monitor saat memeriksa naskah arsip dalam durasi lama.
              </p>
            </div>
            <Switch
              checked={isDark}
              onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
            />
          </div>
        </div>
      </Card>

      {/* Notifikasi Sistem */}
      <Card className="p-5 rounded-md border border-border bg-card shadow-2xs">
        <div className="mb-4 pb-3 border-b border-border">
          <h3 className="font-semibold text-sm text-foreground flex items-center gap-2">
            <Bell className="w-4 h-4 text-primary" />
            Notifikasi &amp; Pengingat Arsip
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Pemberitahuan pembaruan status berkas warga dan proses OCR otomatis.
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between py-2 border-b border-border/60">
            <div>
              <p className="font-medium text-xs text-foreground">Verifikasi Dokumen</p>
              <p className="text-[11px] text-muted-foreground">
                Pemberitahuan saat dokumen yang diajukan disetujui atau terarsip resmi.
              </p>
            </div>
            <Switch checked={notifyVerify} onCheckedChange={setNotifyVerify} />
          </div>

          <div className="flex items-center justify-between py-2 border-b border-border/60">
            <div>
              <p className="font-medium text-xs text-foreground">Selesai Proses OCR</p>
              <p className="text-[11px] text-muted-foreground">
                Pemberitahuan saat ekstraksi naskah dinas selesai dan siap ditinjau.
              </p>
            </div>
            <Switch checked={notifyOcr} onCheckedChange={setNotifyOcr} />
          </div>

          <div className="flex items-center justify-between py-2">
            <div>
              <p className="font-medium text-xs text-foreground">Permohonan Penghapusan Arsip</p>
              <p className="text-[11px] text-muted-foreground">
                Pemberitahuan keputusan admin atas pengajuan hapus dokumen duplikat/salah.
              </p>
            </div>
            <Switch checked={notifyDeletion} onCheckedChange={setNotifyDeletion} />
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-border flex justify-end">
          <Button onClick={handleSave} className="rounded-md bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-medium h-9 px-4 shadow-xs">
            Simpan Pengaturan
          </Button>
        </div>
      </Card>
    </div>
  )
}

"use client"

import { useEffect, useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { STORAGE_CHANGED } from "@/components/shared/app-sidebar"
import { formatFileSize } from "@/lib/file-types"

export function StorageLimitCard() {
  const { toast } = useToast()
  const [limitGb, setLimitGb] = useState("")
  const [usedBytes, setUsedBytes] = useState(0)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch("/api/storage")
      .then((r) => r.json())
      .then((data) => {
        if (!data.success) throw new Error(data.error)
        setUsedBytes(data.usedBytes)
        setLimitGb(String(+(data.limitBytes / 1024 ** 3).toFixed(2)))
        setLoading(false)
      })
      .catch(() => setError("Gagal memuat batas penyimpanan. Muat ulang halaman."))
  }, [])

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storage_limit_gb: limitGb }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error ?? "Gagal menyimpan pengaturan")
      window.dispatchEvent(new Event(STORAGE_CHANGED))
      toast({ title: "Pengaturan disimpan", description: `Batas penyimpanan menjadi ${limitGb} GB.` })
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="p-5 border border-border/80 shadow-2xs">
      <div>
        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Penyimpanan</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          Jika batas tercapai, semua pengguna tidak dapat mengunggah dokumen baru.
          {!loading && ` Terpakai saat ini: ${formatFileSize(usedBytes)}.`}
        </p>
      </div>

      <form onSubmit={handleSave}>
        <fieldset disabled={loading || saving} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="storage-limit" className="text-xs font-semibold">Batas Penyimpanan (GB)</Label>
            <Input
              id="storage-limit"
              type="number"
              min="0.1"
              step="any"
              required
              value={limitGb}
              onChange={(e) => setLimitGb(e.target.value)}
              className="h-9 text-xs font-mono max-w-40"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive break-words">
              {error}
            </p>
          )}

          <Button type="submit" size="sm" className="text-xs">
            {saving ? "Menyimpan..." : "Simpan"}
          </Button>
        </fieldset>
      </form>
    </Card>
  )
}

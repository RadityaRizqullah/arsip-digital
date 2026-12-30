"use client"

import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { AdminHeader } from "@/components/admin/admin-header"
import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Search, Sparkles } from "lucide-react"
import { useState, useEffect } from "react"
import { useToast } from "@/hooks/use-toast"
import { EmbeddingSettingsCard } from "@/components/admin/embedding-settings-card"

export default function AdminSettingsPage() {
  const { toast } = useToast()
  const [aiSuggestEnabled, setAiSuggestEnabled] = useState(true)
  const [semanticSearchEnabled, setSemanticSearchEnabled] = useState(true)
  const [loading, setLoading] = useState(true)
  const [savingAiSuggest, setSavingAiSuggest] = useState(false)
  const [savingSemanticSearch, setSavingSemanticSearch] = useState(false)

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setAiSuggestEnabled(d.settings?.ai_suggest_enabled !== "false")
          setSemanticSearchEnabled(d.settings?.semantic_search_enabled !== "false")
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const handleToggleAiSuggest = async (enabled: boolean) => {
    setAiSuggestEnabled(enabled)
    setSavingAiSuggest(true)
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ai_suggest_enabled: enabled ? "true" : "false" }),
      })
      const d = await res.json()
      if (!d.success) throw new Error(d.error ?? "Gagal menyimpan pengaturan")
      toast({
        title: "Pengaturan disimpan",
        description: `AI Suggest ${enabled ? "diaktifkan" : "dinonaktifkan"}.`,
      })
    } catch {
      setAiSuggestEnabled(!enabled)
      toast({ variant: "destructive", title: "Gagal menyimpan pengaturan" })
    } finally {
      setSavingAiSuggest(false)
    }
  }

  const handleToggleSemanticSearch = async (enabled: boolean) => {
    setSemanticSearchEnabled(enabled)
    setSavingSemanticSearch(true)
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ semantic_search_enabled: enabled ? "true" : "false" }),
      })
      const d = await res.json()
      if (!d.success) throw new Error(d.error ?? "Gagal menyimpan pengaturan")
      toast({
        title: "Pengaturan disimpan",
        description: `Pencarian Semantik ${enabled ? "diaktifkan" : "dinonaktifkan"}.`,
      })
    } catch {
      setSemanticSearchEnabled(!enabled)
      toast({ variant: "destructive", title: "Gagal menyimpan pengaturan" })
    } finally {
      setSavingSemanticSearch(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <AdminSidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <AdminHeader
          title="Pengaturan Sistem"
          description="Konfigurasi fitur dan perilaku sistem E-Arsip Kelurahan."
          badgeText="Pengaturan"
        />

        <div className="mt-4 md:mt-5 space-y-4 max-w-2xl">
          <Card className="p-5 border border-border/80 shadow-2xs">
            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-4">
              Upload Wizard
            </p>

            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <Label
                    className="text-sm font-semibold cursor-pointer"
                    htmlFor="ai-suggest-toggle"
                  >
                    AI Suggest Metadata
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                    {aiSuggestEnabled
                      ? "Aktif: Wizard upload menyertakan langkah saran metadata otomatis oleh AI setelah OCR."
                      : "Nonaktif: Langkah Saran AI dilewati, wizard langsung menuju form Review & Konfirmasi."}
                  </p>
                </div>
              </div>
              <Switch
                id="ai-suggest-toggle"
                checked={aiSuggestEnabled}
                onCheckedChange={handleToggleAiSuggest}
                disabled={loading || savingAiSuggest}
                className="shrink-0 mt-0.5"
              />
            </div>
          </Card>

          <Card className="p-5 border border-border/80 shadow-2xs">
            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-4">
              Pencarian AI
            </p>

            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Search className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <Label
                    className="text-sm font-semibold cursor-pointer"
                    htmlFor="semantic-search-toggle"
                  >
                    Pencarian Semantik
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                    {semanticSearchEnabled
                      ? "Aktif: Pencarian berbasis makna menggunakan AI vektor embedding diaktifkan."
                      : "Nonaktif: Pencarian berbasis makna dinonaktifkan, dokumen baru akan ditandai untuk diproses nanti."}
                  </p>
                </div>
              </div>
              <Switch
                id="semantic-search-toggle"
                checked={semanticSearchEnabled}
                onCheckedChange={handleToggleSemanticSearch}
                disabled={loading || savingSemanticSearch}
                className="shrink-0 mt-0.5"
              />
            </div>
          </Card>

          <EmbeddingSettingsCard />
        </div>
      </main>
    </div>
  )
}

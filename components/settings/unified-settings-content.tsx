"use client"

import { useState, useEffect } from "react"
import { Search, Sparkles, Sliders, UserCircle, Shield } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useToast } from "@/hooks/use-toast"
import { SettingsContent } from "@/components/settings/settings-content"
import { ProfileContent } from "@/components/profile/profile-content"
import { StorageLimitCard } from "@/components/admin/storage-limit-card"
import { AiSuggestSettingsCard } from "@/components/admin/ai-suggest-settings-card"
import { EmbeddingSettingsCard } from "@/components/admin/embedding-settings-card"
import {
  getSettingsTabs,
  isAdminRole,
  resolveSettingsTab,
  type SettingsTabId,
} from "@/lib/role-navigation"
import type { Role } from "@/lib/auth"

interface UnifiedSettingsContentProps {
  role: Role
  initialTab?: SettingsTabId
}

function AdminSystemSettingsPanel() {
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

  const handleToggleSetting = async (
    key: "ai_suggest_enabled" | "semantic_search_enabled",
    enabled: boolean,
    label: string,
    setValue: (v: boolean) => void,
    setSaving: (v: boolean) => void
  ) => {
    setValue(enabled)
    setSaving(true)
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: enabled ? "true" : "false" }),
      })
      const d = await res.json()
      if (!d.success) throw new Error(d.error ?? "Gagal menyimpan pengaturan")
      toast({
        title: "Pengaturan disimpan",
        description: `${label} ${enabled ? "diaktifkan" : "dinonaktifkan"}.`,
      })
    } catch {
      setValue(!enabled)
      toast({ variant: "destructive", title: "Gagal menyimpan pengaturan" })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4 max-w-2xl">
      <StorageLimitCard />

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
            onCheckedChange={(enabled) =>
              handleToggleSetting(
                "ai_suggest_enabled",
                enabled,
                "AI Suggest",
                setAiSuggestEnabled,
                setSavingAiSuggest
              )
            }
            disabled={loading || savingAiSuggest}
            className="shrink-0 mt-0.5"
          />
        </div>
      </Card>

      <AiSuggestSettingsCard />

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
            onCheckedChange={(enabled) =>
              handleToggleSetting(
                "semantic_search_enabled",
                enabled,
                "Pencarian Semantik",
                setSemanticSearchEnabled,
                setSavingSemanticSearch
              )
            }
            disabled={loading || savingSemanticSearch}
            className="shrink-0 mt-0.5"
          />
        </div>
      </Card>

      <EmbeddingSettingsCard />
    </div>
  )
}

export function UnifiedSettingsContent({ role, initialTab }: UnifiedSettingsContentProps) {
  const isAdmin = isAdminRole(role)
  const tabs = getSettingsTabs(role)
  const [activeTab, setActiveTab] = useState<SettingsTabId>(() =>
    resolveSettingsTab(initialTab, role)
  )

  return (
    <Tabs
      value={activeTab}
      onValueChange={(value) => setActiveTab(resolveSettingsTab(value, role))}
      className="space-y-4"
    >
      <TabsList className="h-9 bg-muted p-0.5 rounded-md w-fit flex-wrap">
        {tabs.map((tab) => (
          <TabsTrigger
            key={tab.id}
            value={tab.id}
            className="rounded text-xs font-medium gap-1.5 px-3"
          >
            {tab.id === "preferences" && <Sliders className="w-3.5 h-3.5" />}
            {tab.id === "account" && <UserCircle className="w-3.5 h-3.5" />}
            {tab.id === "system" && <Shield className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />}
            <span>{tab.label}</span>
          </TabsTrigger>
        ))}
      </TabsList>

      <TabsContent value="preferences" className="mt-2">
        <SettingsContent />
      </TabsContent>

      <TabsContent value="account" className="mt-2 max-w-3xl">
        <ProfileContent />
      </TabsContent>

      {isAdmin && (
        <TabsContent value="system" className="mt-2">
          <AdminSystemSettingsPanel />
        </TabsContent>
      )}
    </Tabs>
  )
}

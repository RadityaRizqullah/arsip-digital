"use client"

import { useEffect, useState, type FormEvent } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"

export function AiSuggestSettingsCard() {
  const { toast } = useToast()
  const [baseUrl, setBaseUrl] = useState("")
  const [model, setModel] = useState("")
  const [apiKey, setApiKey] = useState("")
  const [apiKeyMasked, setApiKeyMasked] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const request = async (init?: RequestInit) => {
    const res = await fetch("/api/admin/ai-suggest/config", init)
    const data = await res.json()
    if (!res.ok || !data.success) throw new Error(data.error ?? `HTTP ${res.status}`)
    setBaseUrl(data.config.baseUrl)
    setModel(data.config.model)
    setApiKeyMasked(data.config.apiKeyMasked)
  }

  useEffect(() => {
    request()
      .catch((err) => setError(`Gagal memuat konfigurasi: ${err.message}`))
      .finally(() => setLoading(false))
  }, [])

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await request({
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl, model, apiKey }),
      })
      setApiKey("")
      toast({ title: "Provider AI Suggest disimpan", description: "Koneksi ke provider berhasil diuji." })
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="p-5 border border-border/80 shadow-2xs">
      <div>
        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
          Provider AI Suggest
        </p>
        <p className="text-xs text-muted-foreground mt-0.5">
          Gunakan OpenAI, OpenRouter, Gemini, Ollama, atau API lain yang kompatibel dengan OpenAI. Teks OCR dokumen
          dikirim ke provider ini.
        </p>
      </div>

      <form onSubmit={handleSave}>
        <fieldset disabled={loading || saving} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="ai-base-url" className="text-xs font-semibold">Base URL</Label>
            <Input
              id="ai-base-url"
              type="url"
              required
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://api.openai.com/v1"
              className="h-9 text-xs font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ai-model" className="text-xs font-semibold">Model</Label>
            <Input
              id="ai-model"
              required
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="h-9 text-xs font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="ai-api-key" className="text-xs font-semibold">API Key</Label>
              {apiKeyMasked && (
                <span className="text-[11px] text-muted-foreground font-mono">Tersimpan: {apiKeyMasked}</span>
              )}
            </div>
            <Input
              id="ai-api-key"
              type="password"
              autoComplete="new-password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              aria-describedby="ai-api-key-hint"
              className="h-9 text-xs font-mono"
            />
            <p id="ai-api-key-hint" className="text-[11px] text-muted-foreground">
              Kosongkan untuk tetap memakai key tersimpan, atau jika provider tidak memerlukannya. Mengganti Base URL
              memerlukan key baru.
            </p>
          </div>

          {error && (
            <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive break-words">
              {error}
            </p>
          )}

          <Button type="submit" size="sm" className="text-xs gap-1.5">
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {saving ? "Menguji koneksi..." : "Uji & Simpan"}
          </Button>
        </fieldset>
      </form>
    </Card>
  )
}

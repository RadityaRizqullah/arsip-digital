"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import type {
  EmbeddingProvider,
  LocalEmbeddingModelSpec,
} from "@/lib/embedding-config"
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  RefreshCw,
  Server,
  Square,
  Zap,
} from "lucide-react"

interface EmbeddingConfigPayload {
  provider: EmbeddingProvider
  model: string
  openAiModel?: string
  localModel: string
  baseUrl: string
  hasApiKey: boolean
  apiKeyMasked: string
  apiKeySource: "db" | "env" | "none"
  dimensions: number
  source: "database" | "env"
}

interface LocalModelStatus {
  model_id: string
  display_name: string
  description: string
  dimensions: number
  max_length: number
  quantization: string
  status: "not_installed" | "downloading" | "installed" | "error"
  installed: boolean
  loaded: boolean
  downloaded_bytes: number
  total_bytes: number
  progress_percent: number
  current_file: string | null
  error: string | null
}

interface ArchiveStats {
  totalActive: number
  indexedCurrent: number
  unembeddedCount: number
  outdatedModelCount: number
  needsReembedCount: number
  activeModel: string
  activeDim: number
  activeProvider: string
}

interface ReindexJob {
  id: string
  status: "queued" | "running" | "completed" | "failed" | "cancelled"
  targetModel: string
  targetDim: number
  totalDocs: number
  processedDocs: number
  succeededDocs: number
  failedDocs: number
  lastError: string | null
  triggeredBy: string | null
  startedAt: string
  finishedAt: string | null
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 MB"
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function EmbeddingSettingsCard() {
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [config, setConfig] = useState<EmbeddingConfigPayload | null>(null)
  const [localCatalog, setLocalCatalog] = useState<LocalEmbeddingModelSpec[]>([])
  const [localModels, setLocalModels] = useState<LocalModelStatus[]>([])
  const [localServiceReachable, setLocalServiceReachable] = useState(true)
  const [archiveStats, setArchiveStats] = useState<ArchiveStats | null>(null)
  const [reindexJob, setReindexJob] = useState<ReindexJob | null>(null)

  // Form state
  const [selectedProvider, setSelectedProvider] = useState<EmbeddingProvider>("openai_compatible")
  const [selectedLocalModel, setSelectedLocalModel] = useState("BAAI/bge-m3")
  const [baseUrl, setBaseUrl] = useState("https://openrouter.ai/api/v1")
  const [openAiModel, setOpenAiModel] = useState("nvidia/nemotron-3-embed-1b:free")
  const [apiKeyInput, setApiKeyInput] = useState("")
  const [showApiKey, setShowApiKey] = useState(false)
  const [clearApiKey, setClearApiKey] = useState(false)

  // Action states
  const [testingConn, setTestingConn] = useState(false)
  const [testResult, setTestResult] = useState<{
    ok: boolean
    message: string
    dimensions?: number
  } | null>(null)
  const [savingConfig, setSavingConfig] = useState(false)
  const [startingInstall, setStartingInstall] = useState(false)
  const [startingReindex, setStartingReindex] = useState(false)
  const [cancellingReindex, setCancellingReindex] = useState(false)

  const loadConfig = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/embeddings/config")
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error ?? "Gagal memuat konfigurasi embedding")
      }
      setConfig(data.config)
      setLocalCatalog(data.localCatalog ?? [])
      setLocalModels(data.localModels ?? [])
      setLocalServiceReachable(Boolean(data.localServiceReachable))
      setArchiveStats(data.archiveStats ?? null)
      setReindexJob(data.reindexJob ?? null)

      setSelectedProvider(data.config.provider)
      setSelectedLocalModel(data.config.localModel || "BAAI/bge-m3")
      setBaseUrl(data.config.baseUrl || "https://openrouter.ai/api/v1")
      setOpenAiModel(
        data.config.openAiModel ||
          (data.config.provider === "openai_compatible" ? data.config.model : "") ||
          "nvidia/nemotron-3-embed-1b:free"
      )
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Gagal memuat pengaturan embedding",
        description: err instanceof Error ? err.message : String(err),
      })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    void loadConfig()
  }, [loadConfig])

  const selectedLocalRuntime = useMemo(() => {
    return localModels.find((m) => m.model_id === selectedLocalModel) ?? null
  }, [localModels, selectedLocalModel])

  const selectedLocalSpec = useMemo(() => {
    return localCatalog.find((m) => m.id === selectedLocalModel) ?? null
  }, [localCatalog, selectedLocalModel])

  const isDownloadingLocal = localModels.some((m) => m.status === "downloading")
  const isReindexing = reindexJob?.status === "queued" || reindexJob?.status === "running"

  // Poll local model download progress while downloading
  useEffect(() => {
    if (!isDownloadingLocal) return
    const timer = setInterval(async () => {
      try {
        const res = await fetch("/api/admin/embeddings/local-models")
        const data = await res.json()
        if (res.ok && data.success) {
          setLocalServiceReachable(Boolean(data.reachable))
          setLocalModels(data.models ?? [])
          const finished = (data.models as LocalModelStatus[])?.find(
            (m) => m.model_id === selectedLocalModel && m.installed
          )
          if (finished) {
            toast({
              title: "Model Lokal Terpasang",
              description: `${finished.display_name} siap digunakan (${finished.dimensions} dimensi).`,
            })
          }
        }
      } catch {
        // ignore transient poll errors
      }
    }, 700)
    return () => clearInterval(timer)
  }, [isDownloadingLocal, selectedLocalModel, toast])

  // Poll reindex progress while active
  useEffect(() => {
    if (!isReindexing) return
    const timer = setInterval(async () => {
      try {
        const res = await fetch("/api/admin/embeddings/reindex")
        const data = await res.json()
        if (res.ok && data.success) {
          setReindexJob(data.job ?? null)
          setArchiveStats(data.archiveStats ?? null)
          if (data.job && data.job.status === "completed") {
            toast({
              title: "Re-embedding Selesai",
              description: `${data.job.succeededDocs} dokumen berhasil diindeks ulang.`,
            })
          }
        }
      } catch {
        // ignore transient poll errors
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [isReindexing, toast])

  const refreshLocalModels = async () => {
    try {
      const res = await fetch("/api/admin/embeddings/local-models")
      const data = await res.json()
      if (res.ok && data.success) {
        setLocalServiceReachable(Boolean(data.reachable))
        setLocalModels(data.models ?? [])
      }
    } catch {
      setLocalServiceReachable(false)
    }
  }

  const handleInstallLocalModel = async () => {
    setStartingInstall(true)
    try {
      const res = await fetch("/api/admin/embeddings/local-models/install", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: selectedLocalModel }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error ?? "Gagal memulai unduhan model")
      }
      setLocalServiceReachable(true)
      setLocalModels((prev) => {
        const exists = prev.some((m) => m.model_id === data.model.model_id)
        if (!exists) return [...prev, data.model]
        return prev.map((m) => (m.model_id === data.model.model_id ? data.model : m))
      })
      toast({
        title: "Mengunduh Model Lokal",
        description: `Unduhan ${selectedLocalModel} telah dimulai.`,
      })
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Gagal Mengunduh Model",
        description: err instanceof Error ? err.message : String(err),
      })
    } finally {
      setStartingInstall(false)
    }
  }

  const handleTestOpenAI = async () => {
    setTestingConn(true)
    setTestResult(null)
    try {
      const res = await fetch("/api/admin/embeddings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseUrl,
          model: openAiModel,
          apiKey: apiKeyInput.trim() || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        setTestResult({ ok: false, message: data.error ?? "Tes koneksi gagal" })
        return
      }
      setTestResult({
        ok: true,
        dimensions: data.dimensions,
        message: `Terhubung (${data.latencyMs} ms) — Dimensi vektor terdeteksi: ${data.dimensions}${
          data.dimensionChanged ? " (berbeda dari model aktif saat ini)" : ""
        }`,
      })
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : "Gagal menghubungi server",
      })
    } finally {
      setTestingConn(false)
    }
  }

  const handleSaveConfig = async () => {
    setSavingConfig(true)
    setTestResult(null)
    try {
      const payload =
        selectedProvider === "local"
          ? { provider: "local", localModel: selectedLocalModel }
          : {
              provider: "openai_compatible",
              baseUrl,
              model: openAiModel,
              apiKey: apiKeyInput.trim() || undefined,
              clearApiKey,
            }

      const res = await fetch("/api/admin/embeddings/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error ?? "Gagal menyimpan konfigurasi embedding")
      }

      setConfig(data.config)
      setArchiveStats(data.archiveStats ?? null)
      setApiKeyInput("")
      setClearApiKey(false)

      toast({
        title: "Konfigurasi Embedding Disimpan",
        description: data.dimensionChanged
          ? `Model aktif: ${data.config.model} (${data.config.dimensions} dim). Dokumen dengan dimensi berbeda perlu di-embed ulang.`
          : `Model aktif: ${data.config.model} (${data.config.dimensions} dim).`,
      })
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Gagal Menyimpan Konfigurasi",
        description: err instanceof Error ? err.message : String(err),
      })
    } finally {
      setSavingConfig(false)
    }
  }

  const handleStartReindex = async () => {
    setStartingReindex(true)
    try {
      const res = await fetch("/api/admin/embeddings/reindex", { method: "POST" })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error ?? "Gagal memulai re-embedding")
      }
      setReindexJob(data.job)
      setArchiveStats(data.archiveStats ?? null)
      toast({
        title: "Re-embedding Dimulai",
        description: `Memproses ${data.job.totalDocs} dokumen ke ${data.job.targetModel} (${data.job.targetDim} dim).`,
      })
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Gagal Memulai Re-embedding",
        description: err instanceof Error ? err.message : String(err),
      })
    } finally {
      setStartingReindex(false)
    }
  }

  const handleCancelReindex = async () => {
    setCancellingReindex(true)
    try {
      await fetch("/api/admin/embeddings/reindex", { method: "DELETE" })
      toast({
        title: "Pembatalan diminta",
        description: "Proses akan berhenti setelah dokumen saat ini selesai.",
      })
    } catch {
      // ignore
    } finally {
      setCancellingReindex(false)
    }
  }

  const canSaveLocal =
    localServiceReachable && Boolean(selectedLocalRuntime?.installed) && !isDownloadingLocal

  const reindexPercent =
    reindexJob && reindexJob.totalDocs > 0
      ? Math.min(100, Math.round((reindexJob.processedDocs / reindexJob.totalDocs) * 100))
      : 0

  return (
    <Card className="p-5 border border-border/80 shadow-2xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            Model Embedding &amp; Vektor
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Pilih mesin embedding lokal (on-premise) atau API OpenAI-compatible untuk pencarian semantik.
          </p>
        </div>

        {config && (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary" className="text-[11px] font-mono">
              {config.provider === "local" ? "Lokal" : "OpenAI-Compatible"}
            </Badge>
            <Badge variant="outline" className="text-[11px] font-mono">
              {config.model} ({config.dimensions} dim)
            </Badge>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground py-4">
          <Loader2 className="w-4 h-4 animate-spin" />
          Memuat konfigurasi embedding...
        </div>
      ) : (
        <>
          {/* Provider Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedProvider("openai_compatible")
                setTestResult(null)
              }}
              className={`text-left p-3.5 rounded-lg border transition-colors ${
                selectedProvider === "openai_compatible"
                  ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                  : "border-border hover:bg-muted/40"
              }`}
            >
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-primary shrink-0" />
                <span className="text-xs font-semibold">OpenAI-Compatible API</span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
                Gunakan OpenRouter, OpenAI, vLLM, atau endpoint /embeddings kompatibel lainnya.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedProvider("local")
                setTestResult(null)
              }}
              className={`text-left p-3.5 rounded-lg border transition-colors ${
                selectedProvider === "local"
                  ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                  : "border-border hover:bg-muted/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-xs font-semibold">Model Lokal (On-Premise)</span>
                </div>
                {selectedLocalRuntime?.installed ? (
                  <Badge className="bg-emerald-600 text-white text-[10px]">Terpasang</Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px]">Perlu Unduh</Badge>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
                Jalankan model embedding langsung di server lokal tanpa biaya API atau internet.
              </p>
            </button>
          </div>

          {/* OpenAI-Compatible Configuration Panel */}
          {selectedProvider === "openai_compatible" && (
            <div className="space-y-4 rounded-lg border border-border/80 bg-muted/20 p-4">
              <div className="space-y-1.5">
                <Label htmlFor="emb-base-url" className="text-xs font-semibold">
                  Base URL
                </Label>
                <Input
                  id="emb-base-url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://openrouter.ai/api/v1"
                  className="h-9 text-xs font-mono"
                />
                <p className="text-[11px] text-muted-foreground">
                  Contoh: <code className="text-foreground">https://openrouter.ai/api/v1</code> atau{" "}
                  <code className="text-foreground">https://api.openai.com/v1</code>
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emb-openai-model" className="text-xs font-semibold">
                  Nama Model Embedding
                </Label>
                <Input
                  id="emb-openai-model"
                  value={openAiModel}
                  onChange={(e) => setOpenAiModel(e.target.value)}
                  placeholder="nvidia/nemotron-3-embed-1b:free"
                  className="h-9 text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="emb-api-key" className="text-xs font-semibold">
                    API Key
                  </Label>
                  {config?.hasApiKey && !clearApiKey && (
                    <span className="text-[11px] text-muted-foreground font-mono">
                      Tersimpan: {config.apiKeyMasked} ({config.apiKeySource === "db" ? "Database" : ".env"})
                    </span>
                  )}
                </div>
                <div className="relative">
                  <Input
                    id="emb-api-key"
                    type={showApiKey ? "text" : "password"}
                    value={apiKeyInput}
                    onChange={(e) => {
                      setApiKeyInput(e.target.value)
                      if (e.target.value) setClearApiKey(false)
                    }}
                    placeholder={
                      config?.hasApiKey
                        ? "Biarkan kosong untuk tetap memakai API key tersimpan"
                        : "sk-or-v1-..."
                    }
                    className="h-9 text-xs font-mono pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey((v) => !v)}
                    className="absolute right-2.5 top-2 text-muted-foreground hover:text-foreground"
                    aria-label={showApiKey ? "Sembunyikan API Key" : "Tampilkan API Key"}
                  >
                    {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {config?.apiKeySource === "db" && (
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer pt-0.5">
                    <input
                      type="checkbox"
                      checked={clearApiKey}
                      onChange={(e) => {
                        setClearApiKey(e.target.checked)
                        if (e.target.checked) setApiKeyInput("")
                      }}
                    />
                    Hapus API key tersimpan di database (kembali ke .env jika ada)
                  </label>
                )}
              </div>

              {testResult && (
                <div
                  className={`rounded-md p-2.5 text-xs flex items-start gap-2 border ${
                    testResult.ok
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400"
                      : "bg-destructive/10 border-destructive/30 text-destructive"
                  }`}
                >
                  {testResult.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleTestOpenAI}
                  disabled={testingConn || savingConfig}
                  className="text-xs gap-1.5"
                >
                  {testingConn ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                  Test Koneksi &amp; Deteksi Dimensi
                </Button>

                <Button
                  type="button"
                  size="sm"
                  onClick={handleSaveConfig}
                  disabled={savingConfig || testingConn}
                  className="text-xs gap-1.5"
                >
                  {savingConfig && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Simpan Pengaturan API
                </Button>
              </div>
            </div>
          )}

          {/* Local Model Configuration Panel */}
          {selectedProvider === "local" && (
            <div className="space-y-4 rounded-lg border border-border/80 bg-muted/20 p-4">
              {!localServiceReachable && (
                <div className="rounded-md bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-800 dark:text-amber-300 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2">
                    <Server className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Layanan Python Lokal Tidak Terhubung</p>
                      <p className="text-[11px] opacity-90 mt-0.5">
                        Jalankan <code className="font-mono">python python/ocr_service.py</code> untuk mengelola dan menjalankan model lokal.
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={refreshLocalModels}
                    className="h-7 text-[11px] shrink-0"
                  >
                    <RefreshCw className="w-3 h-3 mr-1" />
                    Cek Ulang
                  </Button>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="local-model-select" className="text-xs font-semibold">
                  Pilih Model Lokal
                </Label>
                <Select value={selectedLocalModel} onValueChange={setSelectedLocalModel}>
                  <SelectTrigger id="local-model-select" className="w-full h-9 text-xs bg-background">
                    <SelectValue placeholder="Pilih model embedding lokal" />
                  </SelectTrigger>
                  <SelectContent>
                    {localCatalog.map((m) => (
                      <SelectItem key={m.id} value={m.id} className="text-xs">
                        {m.displayName} ({m.dimensions} dim • {m.quantization})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedLocalSpec && (
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {selectedLocalSpec.description} Estimasi ukuran unduhan:{" "}
                    <strong>{formatBytes(selectedLocalSpec.estimatedSizeBytes)}</strong>.
                  </p>
                )}
              </div>

              {/* Installation Status & One-Click Installer */}
              <div className="rounded-md border border-border bg-background p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold">Status Model:</span>
                    {selectedLocalRuntime?.installed ? (
                      <Badge className="bg-emerald-600 text-white text-[11px]">
                        Siap Digunakan ({formatBytes(selectedLocalRuntime.total_bytes)})
                      </Badge>
                    ) : selectedLocalRuntime?.status === "downloading" ? (
                      <Badge className="bg-blue-600 text-white text-[11px]">
                        Mengunduh {selectedLocalRuntime.progress_percent.toFixed(1)}%
                      </Badge>
                    ) : selectedLocalRuntime?.status === "error" ? (
                      <Badge variant="destructive" className="text-[11px]">
                        Unduhan Gagal
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[11px]">
                        Belum Terpasang
                      </Badge>
                    )}
                  </div>

                  {!selectedLocalRuntime?.installed && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={handleInstallLocalModel}
                      disabled={
                        !localServiceReachable ||
                        startingInstall ||
                        selectedLocalRuntime?.status === "downloading"
                      }
                      className="h-8 text-xs gap-1.5"
                    >
                      {startingInstall || selectedLocalRuntime?.status === "downloading" ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      {selectedLocalRuntime?.status === "downloading"
                        ? "Sedang Mengunduh..."
                        : selectedLocalRuntime?.status === "error"
                          ? "Coba Unduh Ulang"
                          : `Install ${selectedLocalModel} (1-Klik)`}
                    </Button>
                  )}
                </div>

                {selectedLocalRuntime?.status === "downloading" && (
                  <div className="space-y-1.5 pt-1">
                    <Progress value={selectedLocalRuntime.progress_percent} className="h-2" />
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground font-mono">
                      <span>
                        {selectedLocalRuntime.current_file
                          ? `Mengunduh: ${selectedLocalRuntime.current_file}`
                          : "Mempersiapkan..."}
                      </span>
                      <span>
                        {formatBytes(selectedLocalRuntime.downloaded_bytes)} /{" "}
                        {formatBytes(selectedLocalRuntime.total_bytes)} (
                        {selectedLocalRuntime.progress_percent.toFixed(1)}%)
                      </span>
                    </div>
                  </div>
                )}

                {selectedLocalRuntime?.status === "error" && selectedLocalRuntime.error && (
                  <p className="text-[11px] text-destructive">{selectedLocalRuntime.error}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <p className="text-[11px] text-muted-foreground">
                  {canSaveLocal
                    ? "Model sudah terpasang dan siap diaktifkan."
                    : "Unduh model terlebih dahulu sebelum mengaktifkan mode lokal."}
                </p>

                <Button
                  type="button"
                  size="sm"
                  onClick={handleSaveConfig}
                  disabled={!canSaveLocal || savingConfig}
                  className="text-xs gap-1.5"
                >
                  {savingConfig && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Simpan &amp; Aktifkan Model Lokal
                </Button>
              </div>
            </div>
          )}

          {/* Archive Vector Status & Bulk Re-embedding Section */}
          {archiveStats && (
            <div className="rounded-lg border border-border p-4 space-y-3 bg-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-semibold text-foreground">
                    Status Indeks Vektor Arsip
                  </h4>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {archiveStats.indexedCurrent} dari {archiveStats.totalActive} dokumen aktif cocok dengan{" "}
                    <span className="font-mono text-foreground">{archiveStats.activeModel}</span> (
                    {archiveStats.activeDim} dim).
                  </p>
                </div>

                {archiveStats.needsReembedCount === 0 && !isReindexing && (
                  <Badge className="bg-emerald-600 text-white text-[11px]">Semua Sinkron</Badge>
                )}
              </div>

              {archiveStats.needsReembedCount > 0 && !isReindexing && (
                <div className="rounded-md bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      {archiveStats.needsReembedCount} dokumen perlu di-embed ulang
                    </p>
                    <p className="text-[11px] opacity-90 leading-relaxed">
                      {archiveStats.outdatedModelCount > 0 &&
                        `${archiveStats.outdatedModelCount} dokumen menggunakan model/dimensi vektor lama. `}
                      {archiveStats.unembeddedCount > 0 &&
                        `${archiveStats.unembeddedCount} dokumen belum memiliki vektor embedding. `}
                      Dokumen tersebut tidak akan muncul di pencarian semantik sampai di-embed ulang.
                    </p>
                  </div>
                </div>
              )}

              {reindexJob && (isReindexing || reindexJob.totalDocs > 0) && (
                <div className="rounded-md border border-border bg-muted/20 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">
                      {reindexJob.status === "running" || reindexJob.status === "queued"
                        ? `Memproses re-embedding ke ${reindexJob.targetModel} (${reindexJob.targetDim} dim)...`
                        : reindexJob.status === "completed"
                          ? "Re-embedding massal selesai"
                          : reindexJob.status === "cancelled"
                            ? "Re-embedding dibatalkan"
                            : "Re-embedding terhenti"}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {reindexJob.processedDocs}/{reindexJob.totalDocs} ({reindexPercent}%)
                    </span>
                  </div>
                  <Progress value={reindexPercent} className="h-2" />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span>
                      Berhasil: <strong className="text-emerald-600">{reindexJob.succeededDocs}</strong> • Gagal:{" "}
                      <strong className={reindexJob.failedDocs > 0 ? "text-destructive" : ""}>
                        {reindexJob.failedDocs}
                      </strong>
                    </span>
                    {reindexJob.lastError && (
                      <span className="text-destructive truncate max-w-md" title={reindexJob.lastError}>
                        Catatan terakhir: {reindexJob.lastError}
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {!isReindexing ? (
                  <Button
                    type="button"
                    size="sm"
                    variant={archiveStats.needsReembedCount > 0 ? "default" : "outline"}
                    onClick={handleStartReindex}
                    disabled={startingReindex || archiveStats.needsReembedCount === 0}
                    className="text-xs gap-1.5"
                  >
                    {startingReindex ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    Re-embed Dokumen ({archiveStats.needsReembedCount})
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={handleCancelReindex}
                    disabled={cancellingReindex}
                    className="text-xs gap-1.5"
                  >
                    <Square className="w-3.5 h-3.5" />
                    Hentikan Re-embed
                  </Button>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </Card>
  )
}

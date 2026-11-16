"use client"

import { useState, useRef, useCallback, useEffect, useMemo } from "react"
import { ScanDialog, type ScanResult } from "@/components/upload/scan-dialog"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  UploadCloud,
  FileText,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ScanLine,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  Check,
  ShieldCheck,
  Loader2,
  X,
  Camera,
} from "lucide-react"
import Link from "next/link"
import {
  saveFileToCache,
  getFileFromCache,
  clearFileCache,
  cleanupOldFiles,
} from "@/lib/file-persistence"
// ARCHIVE_CATEGORIES removed â€“ categories are now fetched from the API

type UploadStep = 1 | 2 | 3 | 4 | 5

const EMPTY_METADATA = {
  title: "",
  documentNumber: "",
  category: "",
  classificationCode: "",
  year: new Date().getFullYear().toString(),
  date: "",
  applicantName: "",
  applicantNik: "",
  description: "",
  storageLocation: "",
  tags: "",
}

// ── Wizard state persistence ──────────────────────────────────────────────────
// Primary source of truth: DB job record (via /api/upload-jobs/[id]).
// Secondary: sessionStorage — used as a fast local cache so the UI can restore
// instantly on the same browser session without a full round-trip.
// File objects cannot be serialised — rawFile is intentionally omitted.
// Non-scanned files that had a rawFile will restore on steps ≥ 3 (OCR already
// done); step 2 requires the file, so we fall back to step 1 in that case.

const WIZARD_KEY = "upload_wizard_state"
// Stores the active job ID in localStorage so it survives page closes
const JOB_ID_KEY = "upload_active_job_id"

type SerializedFile = {
  name: string
  size: string
  type: string
  hadRawFile?: boolean  // true when original had rawFile (non-scanned upload)
  tempPath?: string     // temporary storage path for file persistence
  previewUrl?: string   // server URL to use for preview when rawFile is absent
}

type WizardSnapshot = {
  currentStep: UploadStep
  uploadedFile: SerializedFile | null
  ocrProgress: number
  ocrText: string
  ocrEngine: string | null
  ocrError: string | null
  metadata: typeof EMPTY_METADATA
  aiLoading: boolean
  aiError: string | null
  savedDocId: string | null
}

function loadWizardSnapshot(): WizardSnapshot | null {
  try {
    const raw = sessionStorage.getItem(WIZARD_KEY)
    if (!raw) return null
    return JSON.parse(raw) as WizardSnapshot
  } catch {
    return null
  }
}

function saveWizardSnapshot(snap: WizardSnapshot) {
  try {
    sessionStorage.setItem(WIZARD_KEY, JSON.stringify(snap))
  } catch {}
}

function clearWizardSnapshot() {
  try {
    sessionStorage.removeItem(WIZARD_KEY)
  } catch {}
}

export function UploadWorkflow() {
  // ── Hydration-safe snapshot loading ──────────────────────────────────────
  // All state is initialised from SSR-safe defaults on the first render.
  // After mount we: (1) read sessionStorage for fast restore, (2) fetch the
  // active DB job for cross-session/cross-device restore.
  const [mounted, setMounted] = useState(false)

  // Active DB job ID — stored in localStorage so it survives page closes
  const [activeJobId, setActiveJobId] = useState<string | null>(null)
  // Polling state for background processing
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const [currentStep, setCurrentStep] = useState<UploadStep>(1)
  const [uploadedFile, setUploadedFile] = useState<{
    name: string
    size: string
    type: string
    rawFile?: File
    tempPath?: string
    previewUrl?: string
  } | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // ── Mount effect: restore from DB job → sessionStorage → step 1 ─────────
  // Primary restore: fetch the active job from DB (survives browser close).
  // Fallback: sessionStorage snapshot (same-session only).
  const didRestoreRef = useRef(false)
  useEffect(() => {
    if (didRestoreRef.current) return
    didRestoreRef.current = true
    setMounted(true)

    cleanupOldFiles().catch(() => {})

    // ── Helper: resolve the correct fetch URL for a stored tempPath ──────────
    // New-style paths (temp/<jobId>/original.pdf) live in storage/ and are served
    // by /api/storage/. Legacy paths (flat filename) live in uploads/temp/ and
    // are served by /api/upload/temp?path=.
    function tempFetchUrl(tempPath: string): string {
      return tempPath.includes("/") || tempPath.includes("\\")
        ? `/api/storage/${tempPath.split("/").map(encodeURIComponent).join("/")}`
        : `/api/upload/temp?path=${encodeURIComponent(tempPath)}`
    }

    // ── Helper: restore from sessionStorage (same-session fallback) ──────────
    function restoreFromSessionStorage() {
      const saved = loadWizardSnapshot()
      if (!saved) return

      const sf = saved.uploadedFile
      let targetStep: UploadStep = saved.currentStep

      setOcrProgress(saved.ocrProgress)
      setOcrText(saved.ocrText)
      setOcrEngine(saved.ocrEngine)
      setOcrError(saved.ocrError)
      setMetadata(saved.metadata)
      setAiError(saved.aiError)
      setSavedDocId(saved.savedDocId)

      if (!sf) { setCurrentStep(1); return }

      const restoredFile = {
        name: sf.name,
        size: sf.size,
        type: sf.type,
        ...(sf.tempPath        ? { tempPath: sf.tempPath }                     : {}),
        ...(sf.previewUrl      ? { previewUrl: sf.previewUrl }                 : {}),
      }
      setUploadedFile(restoredFile)

      // Case A: OCR finished but user hasn't advanced yet
      if (saved.currentStep === 2 && saved.ocrProgress >= 100 && saved.ocrText) {
        if (saved.aiLoading || (saved.ocrText && !saved.metadata.title)) {
          setCurrentStep(3)
          pendingResumeAi.current = saved.ocrText
        } else {
          targetStep = aiSuggestEnabledRef.current ? 3 : 4
          setCurrentStep(targetStep)
        }
        return
      }

      // Case B: Mid-OCR — re-run OCR once file is available
      if (saved.currentStep === 2 && sf.hadRawFile && sf.tempPath) {
        setCurrentStep(2)
        setOcrProgress(10)
        if (sf.tempPath) {
          fetch(tempFetchUrl(sf.tempPath))
            .then(res => { if (!res.ok) throw new Error("not found"); return res.blob() })
            .then(blob => {
              const mimeType = sf.type === "PDF" ? "application/pdf" : `image/${sf.type.toLowerCase()}`
              const rawFile = new File([blob], sf.name, { type: mimeType })
              setUploadedFile(prev => (prev ? { ...prev, rawFile } : null))
              pendingResumeFile.current = rawFile
            })
            .catch(() => { setCurrentStep(1); setUploadedFile(null); clearWizardSnapshot() })
        } else {
          getFileFromCache("upload_workflow_file")
            .then(cached => {
              if (cached) { setUploadedFile(prev => (prev ? { ...prev, rawFile: cached } : null)); pendingResumeFile.current = cached }
              else { setCurrentStep(1); setUploadedFile(null); clearWizardSnapshot() }
            })
            .catch(() => { setCurrentStep(1); setUploadedFile(null); clearWizardSnapshot() })
        }
        return
      }

      // Case C: AI suggest mid-flight
      if (saved.aiLoading && saved.currentStep === 3 && saved.ocrText) {
        setCurrentStep(3)
        pendingResumeAi.current = saved.ocrText
        return
      }

      // Case D: Normal restore
      setCurrentStep(targetStep)
      if (sf.hadRawFile) {
        const restoreRaw = (fallback: () => void) => {
          if (sf.tempPath) {
            fetch(tempFetchUrl(sf.tempPath))
              .then(res => { if (!res.ok) throw new Error("not found"); return res.blob() })
              .then(blob => {
                const mimeType = sf.type === "PDF" ? "application/pdf" : `image/${sf.type.toLowerCase()}`
                const rawFile = new File([blob], sf.name, { type: mimeType })
                setUploadedFile(prev => (prev ? { ...prev, rawFile } : null))
              })
              .catch(fallback)
          } else { fallback() }
        }
        restoreRaw(() => {
          getFileFromCache("upload_workflow_file")
            .then(cached => { if (cached) setUploadedFile(prev => (prev ? { ...prev, rawFile: cached } : null)) })
            .catch(() => {})
        })
      }
    }

    // ── Primary: restore from DB job ─────────────────────────────────────────
    let storedJobId: string | null = null
    try { storedJobId = localStorage.getItem(JOB_ID_KEY) } catch {}

    if (!storedJobId) { restoreFromSessionStorage(); return }

    fetch(`/api/upload-jobs/${storedJobId}`)
      .then(r => r.json())
      .then(d => {
        if (!d.success || !d.job) { restoreFromSessionStorage(); return }

        const job = d.job
        const dbStatus: string = job.status

        // Completed jobs are done — clear and start fresh
        if (dbStatus === "completed") { clearActiveJob(); restoreFromSessionStorage(); return }

        setActiveJobId(storedJobId)

        // Restore file info display.
        // previewUrl lets the preview panel show the file immediately after refresh
        // without needing rawFile in memory.
        const fileStorageUrl = job.filePath
          ? `/api/storage/${job.filePath.split("/").map(encodeURIComponent).join("/")}`
          : null

        setUploadedFile({
          name: job.originalName || "document",
          size: job.fileSize || "",
          type: job.fileType || "",
          tempPath: job.filePath,
          ...(fileStorageUrl ? { previewUrl: fileStorageUrl } : {}),
        })

        // Restore OCR results
        if (job.extractedText) { setOcrText(job.extractedText); setOcrProgress(100) }
        if (job.ocrEngine) setOcrEngine(job.ocrEngine)

        // Restore AI suggested metadata
        if (job.suggestedMetadata) {
          const s = job.suggestedMetadata as Record<string, string>
          setMetadata(prev => ({
            ...prev,
            title: s.title ?? prev.title,
            documentNumber: s.documentNumber ?? prev.documentNumber,
            year: s.year ?? prev.year,
            date: s.date ?? prev.date,
            applicantName: s.applicantName ?? prev.applicantName,
            applicantNik: s.applicantNik ?? prev.applicantNik,
            description: s.description ?? prev.description,
            tags: s.tags ?? prev.tags,
          }))
        }

        // User-saved final metadata takes precedence
        if (job.finalMetadata) {
          const f = job.finalMetadata as Record<string, string>
          setMetadata(prev => ({ ...prev, ...f }))
        }

        if (dbStatus === "processing_ocr" || dbStatus === "queued" || dbStatus === "processing_ai") {
          setCurrentStep(2)
          setOcrProgress(dbStatus === "processing_ai" ? 60 : 20)
          startPolling(storedJobId!)
        } else if (dbStatus === "awaiting_review") {
          setCurrentStep(job.currentStep as UploadStep)
        } else if (dbStatus === "failed") {
          setCurrentStep(job.currentStep as UploadStep)
          setOcrError(job.errorMessage ?? "Terjadi kesalahan saat memproses dokumen.")
        } else if (dbStatus === "uploaded") {
          // File is on disk but OCR hasn't started — kick off processing and show step 2
          setCurrentStep(2)
          setOcrProgress(5)
          fetch(`/api/upload-jobs/${storedJobId}/process`, { method: "POST" })
            .then(r => r.json())
            .then(pd => { if (pd.success) startPolling(storedJobId!) })
            .catch(() => {})
        } else {
          // Unknown/unexpected status — start fresh
          setCurrentStep(1)
        }
      })
      .catch(() => restoreFromSessionStorage())
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Ref used by the mount effect to hand a freshly-fetched File directly
  // to runOcrAndProceed without relying on a stale closure over uploadedFile.
  const pendingResumeFile = useRef<File | null>(null)

  // Ref always tracking the current uploaded file — lets runOcrAndProceed
  // read the latest value even when called from a stale closure.
  const uploadedFileRef = useRef(uploadedFile)
  useEffect(() => { uploadedFileRef.current = uploadedFile }, [uploadedFile])

  // Ref tracking current aiSuggestEnabled for use inside async closures
  const aiSuggestEnabledRef = useRef(true)

  // ── Job polling helpers ───────────────────────────────────────────────────
  function clearActiveJob() {
    try { localStorage.removeItem(JOB_ID_KEY) } catch {}
    setActiveJobId(null)
    if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null }
  }

  function startPolling(jobId: string) {
    if (pollingRef.current) return // already polling
    pollingRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/upload-jobs/${jobId}`)
        const d = await res.json()
        if (!d.success || !d.job) return

        const job = d.job
        const status: string = job.status

        // Update progress bar
        setOcrProgress(job.progress ?? 0)

        if (status === "processing_ai") {
          setOcrProgress(60)
        }

        if (status === "awaiting_review" || status === "failed" || status === "completed") {
          // Stop polling
          if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null }

          if (status === "awaiting_review") {
            // Apply results
            if (job.extractedText) setOcrText(job.extractedText)
            if (job.ocrEngine) setOcrEngine(job.ocrEngine)
            setOcrProgress(100)

            if (job.suggestedMetadata) {
              const s = job.suggestedMetadata as Record<string, string>
              setMetadata(prev => ({
                ...prev,
                title: s.title ?? prev.title,
                documentNumber: s.documentNumber ?? prev.documentNumber,
                year: s.year ?? prev.year,
                date: s.date ?? prev.date,
                applicantName: s.applicantName ?? prev.applicantName,
                applicantNik: s.applicantNik ?? prev.applicantNik,
                description: s.description ?? prev.description,
                tags: s.tags ?? prev.tags,
              }))
            }
            setCurrentStep(job.currentStep as UploadStep)
          } else if (status === "failed") {
            setOcrProgress(100)
            setOcrError(job.errorMessage ?? "Terjadi kesalahan saat memproses dokumen.")
            setCurrentStep(job.currentStep as UploadStep > 2 ? job.currentStep as UploadStep : 2)
          }
        }
      } catch {
        // Network error — keep polling, will recover on reconnect
      }
    }, 3000)
  }

  // Stop polling on unmount
  useEffect(() => {
    return () => {
      if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null }
    }
  }, [])

  // Stable object URL for the preview panel — recomputed only when rawFile changes.
  // Falls back to a server URL (previewUrl) when no rawFile is available (e.g. after page refresh).
  const previewObjectUrl = useMemo(() => {
    if (uploadedFile?.rawFile) return URL.createObjectURL(uploadedFile.rawFile)
    if (uploadedFile?.previewUrl) return uploadedFile.previewUrl
    return null
  }, [uploadedFile?.rawFile, uploadedFile?.previewUrl])

  // Revoke the object URL on unmount or when it changes (only for blob: URLs, not server URLs).
  useEffect(() => {
    return () => {
      if (previewObjectUrl?.startsWith("blob:")) URL.revokeObjectURL(previewObjectUrl)
    }
  }, [previewObjectUrl])

  // Camera scan dialog
  const [scanDialogOpen, setScanDialogOpen] = useState(false)

  const [ocrProgress, setOcrProgress] = useState(0)
  const [ocrText, setOcrText] = useState("")
  const [ocrEngine, setOcrEngine] = useState<string | null>(null)
  const [ocrError, setOcrError] = useState<string | null>(null)

  const [metadata, setMetadata] = useState({ ...EMPTY_METADATA })
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)

  const [saveLoading, setSaveLoading] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [savedDocId, setSavedDocId] = useState<string | null>(null)
  const [aiSuggestEnabled, setAiSuggestEnabled] = useState(true)

  // ── Camera scan completion handler ──────────────────────────────────────
  const pendingScanAiRef = useRef<string | null>(null)

  // pendingResumeAi holds the ocrText to re-run AI suggest after mount
  const pendingResumeAi = useRef<string | null>(null)

  const handleScanComplete = useCallback((result: ScanResult) => {
    setScanDialogOpen(false)

    // Camera scan created a job - store the jobId and start polling
    const jobId = result.jobId
    try {
      localStorage.setItem(JOB_ID_KEY, jobId)
    } catch {}
    setActiveJobId(jobId)

    // Fetch the job to get file info
    fetch(`/api/upload-jobs/${jobId}`)
      .then(r => r.json())
      .then(d => {
        if (!d.success || !d.job) return

        const job = d.job
        const fileStorageUrl = job.filePath
          ? `/api/storage/${job.filePath.split("/").map(encodeURIComponent).join("/")}`
          : null

        setUploadedFile({
          name: job.originalName || "scan.png",
          size: job.fileSize || "",
          type: job.fileType || "PNG",
          tempPath: job.filePath,
          ...(fileStorageUrl ? { previewUrl: fileStorageUrl } : {}),
        })

        if (result.extractedText) {
          // Pre-extracted OCR result (legacy flow)
          setOcrText(result.extractedText)
          setOcrEngine(result.ocrEngine || "paddleocr")
          setOcrError(null)
          setOcrProgress(100)
          setMetadata({ ...EMPTY_METADATA })
          setSavedDocId(null)
          setSaveError(null)

          // Jump to step 3 (AI suggest) or step 4 if AI disabled
          if (aiSuggestEnabledRef.current && result.extractedText?.trim()) {
            setCurrentStep(3)
            pendingScanAiRef.current = result.extractedText
          } else {
            setCurrentStep(4)
          }
        } else {
          // Decoupled flow: Trigger background OCR on the saved clean cropped image
          setCurrentStep(2)
          setOcrProgress(10)
          setAiError(null)
          setOcrError(null)
          setOcrEngine(null)

          fetch(`/api/upload-jobs/${jobId}/process`, { method: "POST" })
            .then(pr => pr.json())
            .then(pd => {
              if (!pd.success) {
                setOcrError(pd.error ?? "Gagal memulai pemrosesan dokumen")
              }
              startPolling(jobId)
            })
            .catch(err => {
              setOcrError(err instanceof Error ? err.message : String(err))
              startPolling(jobId)
            })
        }
      })
      .catch(() => {
        setOcrError("Failed to load scan job")
      })
  }, [])

  // Fire AI suggestion once step 3 is active (scan completion OR resume after refresh)
  useEffect(() => {
    const text = pendingScanAiRef.current ?? pendingResumeAi.current
    if (currentStep === 3 && text) {
      pendingScanAiRef.current = null
      pendingResumeAi.current = null
      ;(async () => {
        setAiLoading(true)
        setAiError(null)
        try {
          const res = await fetch("/api/ai-suggest", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ocrText: text }),
          })
          const data = await res.json()
          if (!res.ok || !data.success) throw new Error(data.error ?? "AI suggestion failed")
          setMetadata((prev) => ({
            ...prev,
            title: data.metadata.title ?? "",
            documentNumber: data.metadata.documentNumber ?? "",
            classificationCode: "",
            year: data.metadata.year ?? new Date().getFullYear().toString(),
            date: data.metadata.date ?? "",
            applicantName: data.metadata.applicantName ?? "",
            applicantNik: data.metadata.applicantNik ?? "",
            description: data.metadata.description ?? "",
            tags: data.metadata.tags ?? "",
          }))
        } catch (err) {
          setAiError(err instanceof Error ? err.message : String(err))
        } finally {
          setAiLoading(false)
        }
      })()
    }
  }, [currentStep])

  // Categories from admin panel
  const [availableCategories, setAvailableCategories] = useState<
    { id: string; code: string; name: string; classificationCodes: { id: string; code: string }[] }[]
  >([])
  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setAvailableCategories(
            (d.categories as any[])
              .filter((c) => c.active)
              .map((c) => ({
                id: c.id,
                code: c.code,
                name: c.name,
                classificationCodes: (c.classificationCodes ?? []).map((cc: any) => ({
                  id: cc.id,
                  code: cc.code,
                })),
              }))
          )
        }
      })
      .catch(() => {})
  }, [])

  // ── Persist wizard state to sessionStorage ──────────────────────────────
  // Only write after mount — the first render always has default state and
  // would clobber a valid saved snapshot before the mount effect reads it.
  useEffect(() => {
    if (!mounted) return
    // Don't persist the "completed" step as there's nothing to resume
    if (currentStep === 5 && savedDocId) return
    const snap: WizardSnapshot = {
      currentStep,
      uploadedFile: uploadedFile
        ? {
            name: uploadedFile.name,
            size: uploadedFile.size,
            type: uploadedFile.type,
            tempPath: uploadedFile.tempPath,
            previewUrl: uploadedFile.previewUrl,
            hadRawFile: !!uploadedFile.rawFile,
          }
        : null,
      ocrProgress,
      ocrText,
      ocrEngine,
      ocrError,
      metadata,
      aiLoading,
      aiError,
      savedDocId,
    }
    saveWizardSnapshot(snap)

    // Also sync wizard step to DB job so cross-device restore lands correctly
    if (activeJobId && currentStep !== 2) {
      fetch(`/api/upload-jobs/${activeJobId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentStep }),
      }).catch(() => {})
    }
  }, [mounted, currentStep, uploadedFile, ocrProgress, ocrText, ocrEngine, ocrError, metadata, aiLoading, aiError, savedDocId, activeJobId])

  // Fetch AI Suggest setting — also keep the ref in sync for use inside async closures
  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          const enabled = d.settings?.ai_suggest_enabled !== "false"
          setAiSuggestEnabled(enabled)
          aiSuggestEnabledRef.current = enabled
        }
      })
      .catch(() => {})
  }, [])

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const handleFileSelect = (file: File) => {
    const ext = file.name.split(".").pop()?.toUpperCase() ?? ""
    const knownTypes = ["PDF", "JPG", "JPEG", "PNG", "DOCX", "DOC", "XLSX", "XLS", "WEBP", "TIFF", "TIF", "BMP"]
    if (!knownTypes.includes(ext) || file.size > 30 * 1024 * 1024) {
      setSaveError("Gunakan file PDF, DOCX, XLSX, JPG, PNG, atau format gambar lainnya dengan ukuran maksimal 30MB.")
      return
    }

    setMetadata({ ...EMPTY_METADATA })
    setSavedDocId(null)
    setSaveError(null)
    setAiError(null)
    setOcrError(null)
    setOcrEngine(null)

    // Create a persistent DB job — also save to IndexedDB as same-session backup
    saveFileToCache("upload_workflow_file", file).catch(() => {})

    const formData = new FormData()
    formData.append("file", file)

    fetch("/api/upload-jobs", { method: "POST", body: formData })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          const jobId: string = data.jobId
          // Persist job ID so it survives page closes
          try { localStorage.setItem(JOB_ID_KEY, jobId) } catch {}
          setActiveJobId(jobId)
          setUploadedFile({
            name: file.name,
            size: formatFileSize(file.size),
            type: ext === "JPEG" ? "JPG" : ext,
            rawFile: file,
            tempPath: data.filename,
          })
        } else {
          // Fallback: no DB job — still allow in-session workflow
          setUploadedFile({
            name: file.name,
            size: formatFileSize(file.size),
            type: ext === "JPEG" ? "JPG" : ext,
            rawFile: file,
          })
        }
      })
      .catch(() => {
        // Network error — fallback to legacy temp upload
        const legacyForm = new FormData()
        legacyForm.append("file", file)
        fetch("/api/upload/temp", { method: "POST", body: legacyForm })
          .then(r => r.json())
          .then(d => {
            setUploadedFile({
              name: file.name,
              size: formatFileSize(file.size),
              type: ext === "JPEG" ? "JPG" : ext,
              rawFile: file,
              ...(d.success ? { tempPath: d.tempPath } : {}),
            })
          })
          .catch(() => {
            setUploadedFile({
              name: file.name,
              size: formatFileSize(file.size),
              type: ext === "JPEG" ? "JPG" : ext,
              rawFile: file,
            })
          })
      })
  }

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFileSelect(file)
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  // ── Core OCR trigger ─────────────────────────────────────────────────────
  // When a DB job ID exists: trigger background processing and poll for results.
  // Fallback (scan workflow or no-job): run OCR inline as before.
  const runOcrAndProceed = async (explicitFile?: File) => {
    const currentFile = explicitFile ?? uploadedFileRef.current?.rawFile

    // ── DB-job path: trigger background processing ──────────────────────────
    const currentJobId = activeJobId
    if (currentJobId && !explicitFile) {
      setCurrentStep(2)
      setOcrProgress(10)
      setAiError(null)
      setOcrError(null)
      setOcrEngine(null)

      try {
        const res = await fetch(`/api/upload-jobs/${currentJobId}/process`, { method: "POST" })
        const data = await res.json()
        if (!res.ok || !data.success) throw new Error(data.error ?? "Failed to start processing")
        // Start polling for status updates
        startPolling(currentJobId)
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        setOcrError(`Gagal memulai pemroses: ${msg}`)
        setOcrProgress(100)
        setTimeout(() => setCurrentStep(aiSuggestEnabledRef.current ? 3 : 4), 400)
      }
      return
    }

    // ── Inline OCR path: scan workflow or no-job fallback ──────────────────
    if (!currentFile) return

    setCurrentStep(2)
    setOcrProgress(10)
    setAiError(null)
    setOcrError(null)
    setOcrEngine(null)

    const form = new FormData()
    const fileName = uploadedFileRef.current?.name ?? currentFile.name
    form.append("file", currentFile, fileName)

    let extractedText = ""
    try {
      setOcrProgress(30)
      const res = await fetch("/api/ocr", { method: "POST", body: form })
      setOcrProgress(80)
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error ?? "OCR service error")
      extractedText = (data.text as string) ?? ""
      setOcrEngine((data.ocrEngine as string) ?? null)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setOcrError(msg)
      setOcrProgress(100)
      setTimeout(() => {
        if (aiSuggestEnabledRef.current) {
          setCurrentStep(3)
          if (extractedText) pendingScanAiRef.current = extractedText
        } else {
          setCurrentStep(4)
        }
      }, 400)
      return
    }

    setOcrText(extractedText)
    setOcrProgress(100)
    setTimeout(() => {
      if (aiSuggestEnabledRef.current) {
        setCurrentStep(3)
        pendingScanAiRef.current = extractedText
      } else {
        setCurrentStep(4)
      }
    }, 400)
  }

  // ── Effect: resume OCR when the mount effect has fetched the file ────────
  // The mount effect stores the recovered File in pendingResumeFile.
  // When uploadedFile.rawFile is set (by the mount effect's setUploadedFile),
  // this effect fires and kicks off OCR with the confirmed fresh file.
  const ocrResumeStarted = useRef(false)
  useEffect(() => {
    if (ocrResumeStarted.current) return
    if (!pendingResumeFile.current) return
    if (!uploadedFile?.rawFile) return
    ocrResumeStarted.current = true
    const file = pendingResumeFile.current
    pendingResumeFile.current = null
    runOcrAndProceed(file)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uploadedFile?.rawFile])

  const fetchAiSuggestions = async (text: string) => {
    setAiLoading(true)
    setAiError(null)
    try {
      const res = await fetch("/api/ai-suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ocrText: text }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error ?? "AI suggestion failed")
      }
      setMetadata((prev) => ({
        ...prev,
        title: data.metadata.title ?? "",
        documentNumber: data.metadata.documentNumber ?? "",
        // category intentionally not set — user must pick from /admin/categories
        // storageLocation intentionally not set — filled by staff
        classificationCode: "",
        year: data.metadata.year ?? new Date().getFullYear().toString(),
        date: data.metadata.date ?? "",
        applicantName: data.metadata.applicantName ?? "",
        applicantNik: data.metadata.applicantNik ?? "",
        description: data.metadata.description ?? "",
        tags: data.metadata.tags ?? "",
      }))
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setAiError(msg)
    } finally {
      setAiLoading(false)
    }
  }

  const handleSaveDocument = async () => {
    // Allow both a regular uploaded file and a scanned file (no rawFile for scanned)
    if (!uploadedFile) {
      setSaveError("Pilih file dokumen terlebih dahulu.")
      return
    }
    if (!metadata.title.trim() || !metadata.category || !metadata.year.trim()) {
      setSaveError("Judul, kategori, dan tahun wajib diisi.")
      return
    }

    setSaveLoading(true)
    setSaveError(null)
    try {
      // ── Fast path: job-based upload → call the confirm endpoint ──────────
      // The confirm endpoint atomically moves the temp file to permanent storage
      // and creates the Document record in a single transaction.
      // This handles both regular uploads AND camera scans (which now create jobs).
      if (activeJobId) {
        const confirmRes = await fetch(`/api/upload-jobs/${activeJobId}/confirm`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: metadata.title,
            documentNumber: metadata.documentNumber,
            category: metadata.category,
            classificationCode: metadata.classificationCode,
            year: metadata.year,
            date: metadata.date,
            applicantName: metadata.applicantName,
            applicantNik: metadata.applicantNik,
            description: metadata.description,
            storageLocation: metadata.storageLocation,
            tags: metadata.tags,
            ocrSnippet: ocrText.slice(0, 300),
            ocrFullText: ocrText,
            ocrConfidence: 0,
          }),
        })
        const confirmData = await confirmRes.json()
        if (!confirmRes.ok || !confirmData.success) {
          throw new Error(confirmData.error ?? "Gagal mengkonfirmasi dokumen")
        }
        setSavedDocId(confirmData.id)
        clearActiveJob()
        clearFileCache("upload_workflow_file").catch(() => {})
        clearWizardSnapshot()
        setCurrentStep(5)
        return
      }

      // ── Legacy path: direct-upload without a job (rare fallback) ─────────
      let fileType: string
      let fileSize: string
      let fileUrl: string
      let storagePath: string

      if (uploadedFile.tempPath) {
        // File was temporarily uploaded and persisted across page reload
        // Move it to permanent storage
        const moveRes = await fetch("/api/upload/temp", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tempPath: uploadedFile.tempPath }),
        })
        const moveData = await moveRes.json()
        if (!moveRes.ok || !moveData.success) {
          throw new Error(moveData.error ?? "Gagal memindahkan file")
        }
        fileType = uploadedFile.type
        fileSize = uploadedFile.size
        fileUrl = `/api/files/${encodeURIComponent(moveData.filename)}`
        storagePath = moveData.filename
      } else {
        if (!uploadedFile.rawFile) {
          setSaveError("Pilih file dokumen terlebih dahulu.")
          setSaveLoading(false)
          return
        }
        const formData = new FormData()
        formData.append("file", uploadedFile.rawFile)
        const uploadRes = await fetch("/api/upload", { method: "POST", body: formData })
        const uploadData = await uploadRes.json()
        if (!uploadRes.ok || !uploadData.success) {
          throw new Error(uploadData.error ?? "Gagal menyimpan file")
        }
        fileType = uploadData.fileType
        fileSize = uploadData.fileSize
        fileUrl = `/api/files/${encodeURIComponent(uploadData.filename)}`
        storagePath = uploadData.filename
      }

      // Determine thumbnail URL:
      //  - Images (JPG/PNG): the file itself is the thumbnail.
      //  - PDFs: generate a JPEG thumbnail via the Python service (non-critical).
      let thumbnailUrl: string | null = null
      const _ft = (fileType ?? "").toUpperCase()
      if (["JPG", "JPEG", "PNG"].includes(_ft)) {
        thumbnailUrl = fileUrl
      } else if (_ft === "PDF") {
        // storagePath is the filename inside uploads/ for regular uploads
        try {
          const thumbRes = await fetch("/api/thumbnail", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ storagePath }),
          })
          if (thumbRes.ok) {
            const thumbData = await thumbRes.json()
            if (thumbData.success) thumbnailUrl = thumbData.thumbnailUrl as string
          }
        } catch {
          // Thumbnail generation is non-critical; continue the upload without it
        }
      }

      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: metadata.title,
          documentNumber: metadata.documentNumber,
          category: metadata.category,
          classificationCode: metadata.classificationCode,
          year: metadata.year,
          date: metadata.date,
          fileType,
          fileSize,
          fileUrl,
          storagePath,
          thumbnailUrl,
          uploadedBy: "sistem",
          applicantName: metadata.applicantName,
          applicantNik: metadata.applicantNik,
          description: metadata.description,
          tags: metadata.tags,
          ocrSnippet: ocrText.slice(0, 300),
          ocrFullText: ocrText,
          storageLocation: metadata.storageLocation,
          ocrConfidence: 0,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error ?? "Gagal menyimpan metadata dokumen")
      }
      setSavedDocId(data.id)

      // Mark DB job as completed and clear the job ID
      if (activeJobId) {
        fetch(`/api/upload-jobs/${activeJobId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "completed" }),
        }).catch(() => {})
        clearActiveJob()
      }

      // Clean up temp file and cache after successful save (legacy path only)
      // Job-based uploads are cleaned up by the confirm endpoint.
      if (uploadedFile.tempPath && !uploadedFile.tempPath.includes("/") && !uploadedFile.tempPath.includes("\\")) {
        fetch(`/api/upload/temp?path=${encodeURIComponent(uploadedFile.tempPath)}`, {
          method: "DELETE",
        }).catch(() => {})
      }
      clearFileCache("upload_workflow_file").catch(() => {})

      clearWizardSnapshot()
      setCurrentStep(5)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setSaveError(msg)
    } finally {
      setSaveLoading(false)
    }
  }

  const handleReset = () => {
    // Cancel the DB job and delete its temp file
    if (activeJobId) {
      fetch(`/api/upload-jobs/${activeJobId}`, { method: "DELETE" }).catch(() => {})
    } else if (uploadedFile?.tempPath) {
      // Legacy temp path cleanup
      fetch(`/api/upload/temp?path=${encodeURIComponent(uploadedFile.tempPath)}`, {
        method: "DELETE",
      }).catch(() => {})
    }

    clearActiveJob()
    clearWizardSnapshot()
    clearFileCache("upload_workflow_file").catch(() => {})
    setCurrentStep(1)
    setUploadedFile(null)
    setOcrProgress(0)
    setOcrText("")
    setOcrEngine(null)
    setOcrError(null)
    setMetadata({ ...EMPTY_METADATA })
    setAiLoading(false)
    setAiError(null)
    setSaveLoading(false)
    setSaveError(null)
    setSavedDocId(null)
    setScanDialogOpen(false)
  }

  const stepsHeader = [
    { num: 1, label: "Upload Berkas", icon: UploadCloud },
    { num: 2, label: "Scanning OCR", icon: ScanLine },
    { num: 3, label: "Saran AI", icon: Sparkles },
    { num: 4, label: "Review Form", icon: FileText },
    { num: 5, label: "Selesai Arsip", icon: CheckCircle2 },
  ]

  return (
    <div className="space-y-6">
      {/* 5-Step Process Indicator */}
      <Card className="p-4 sm:p-5 rounded-2xl border border-border/80 shadow-sm bg-card">
        <div className="flex items-center justify-between overflow-x-auto pb-1 gap-2">
          {stepsHeader.map((step, idx) => {
            const Icon = step.icon
            const isCompleted = currentStep > step.num
            const isCurrent = currentStep === step.num
            const isSkipped = step.num === 3 && !aiSuggestEnabled && currentStep > 3

            return (
              <div key={step.num} className="flex items-center gap-2 shrink-0">
                <div
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-300 ${
                    isCurrent
                      ? "bg-primary text-primary-foreground shadow-sm shadow-primary/30"
                      : isSkipped
                      ? "bg-muted/60 text-muted-foreground/50 line-through"
                      : isCompleted
                      ? "bg-emerald-500/10 text-emerald-600"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-lg flex items-center justify-center text-[11px] font-bold ${
                      isCurrent
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : isSkipped
                        ? "bg-muted-foreground/10 text-muted-foreground/40"
                        : isCompleted
                        ? "bg-emerald-600 text-white"
                        : "bg-muted-foreground/20 text-muted-foreground"
                    }`}
                  >
                    {isCompleted ? <Check className="w-3 h-3" /> : step.num}
                  </div>
                  <span>{step.label}</span>
                </div>

                {idx < stepsHeader.length - 1 && (
                  <div className="w-4 h-px bg-border/60 shrink-0" />
                )}
              </div>
            )
          })}
        </div>
      </Card>

      {/* STEP 1: UPLOAD FILE */}
      {currentStep === 1 && (
        <Card className="p-6 rounded-2xl border border-border/80 shadow-sm space-y-5 animate-slide-in-up">
          <div className="flex items-center gap-3 border-b border-border/70 pb-4">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">Upload Berkas Dokumen</h3>
              <p className="text-xs text-muted-foreground">
                Upload PDF, DOCX, XLSX, JPG, PNG, atau format lainnya untuk diproses OCR dan diarsipkan.
              </p>
            </div>
          </div>

          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => fileInputRef.current?.click()}
            className={`relative border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all duration-200 ${
              isDragging
                ? "border-primary bg-primary/5"
                : uploadedFile
                ? "border-emerald-500/50 bg-emerald-500/5"
                : "border-border/60 hover:border-primary/40 hover:bg-muted/30"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.jpg,.jpeg,.png,.docx,.doc,.xlsx,.xls,.webp,.tiff,.tif,.bmp"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) handleFileSelect(file)
              }}
            />
            {uploadedFile ? (
              <div className="space-y-2">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto bg-emerald-500/10 text-emerald-600">
                  <FileText className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-foreground">{uploadedFile.name}</p>
                <p className="text-xs text-muted-foreground">
                  {uploadedFile.size} · {uploadedFile.type}
                </p>
                <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[10px]">
                  <Check className="w-3 h-3 mr-1" />
                  Siap diproses
                </Badge>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-muted text-muted-foreground flex items-center justify-center mx-auto">
                  <UploadCloud className="w-7 h-7" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Seret & lepas berkas di sini
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    atau klik untuk memilih Â· PDF, DOCX, XLSX, JPG, PNG Â· Maks. 30 MB
                  </p>
                </div>
              </div>
            )}
          </div>

          {uploadedFile && (
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setUploadedFile(null)}
                className="text-xs rounded-xl"
              >
                <X className="w-3.5 h-3.5 mr-1" />
                Ganti Berkas
              </Button>
              <Button
                onClick={() => runOcrAndProceed()}
                className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold gap-1.5"
              >
                <ScanLine className="w-3.5 h-3.5" />
                Mulai Scanning OCR
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          )}

          {!uploadedFile && (
            <div className="flex flex-col items-center gap-3 pt-2">
              <div className="flex items-center gap-2">
                <Button
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold gap-1.5"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  Pilih Berkas
                </Button>

                <span className="text-xs text-muted-foreground">atau</span>

                <Button
                  variant="outline"
                  onClick={() => setScanDialogOpen(true)}
                  className="rounded-xl text-xs font-bold gap-1.5 border-primary/40 text-primary hover:bg-primary/5"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Scan Kamera HP
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground text-center">
                Scan QR → foto dokumen fisik dengan HP → proses otomatis
              </p>
            </div>
          )}
        </Card>
      )}

      {/* STEP 2: OCR SCANNING */}
      {currentStep === 2 && (
        <Card className="p-8 rounded-2xl border border-primary/20 shadow-md space-y-5 text-center animate-slide-in-up">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto animate-pulse">
            <ScanLine className="w-8 h-8" />
          </div>

          <div className="space-y-1">
            <h3 className="text-lg font-bold text-foreground">
              Memproses Dokumen &amp; Ekstraksi Teks...
            </h3>
            <p className="text-xs text-muted-foreground">
              {ocrProgress < 30
                ? "Mengirim berkas ke OCR pipeline..."
                : ocrProgress < 80
                ? "Membaca teks, nomor registrasi, nama warga, dan metadata..."
                : "Menyiapkan hasil ekstraksi untuk analisis AI..."}
            </p>
          </div>

          <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
            <div
              className="bg-primary h-full rounded-full transition-all duration-500"
              style={{ width: `${ocrProgress}%` }}
            />
          </div>

          <div className="text-xs font-mono font-bold text-primary">
            {ocrProgress}%
          </div>
        </Card>
      )}

      {/* STEP 3: AI SUGGESTIONS */}
      {currentStep === 3 && (
        <Card className="p-6 rounded-2xl border border-primary/30 shadow-md space-y-5 animate-slide-in-up">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/70 pb-4">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">Saran Metadata AI</h3>
                <p className="text-xs text-muted-foreground">
                  {aiLoading
                    ? "AI sedang menganalisis teks OCR..."
                    : aiError
                    ? "Gagal mendapatkan saran AI"
                    : "Data otomatis terdeteksi dari teks OCR."}
                </p>
              </div>
            </div>

            {!aiLoading && !aiError && (
              <Badge
                variant="outline"
                className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs self-start sm:self-auto"
              >
                <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                Teks Sah Terdeteksi
              </Badge>
            )}

            {aiLoading && (
              <Badge
                variant="outline"
                className="bg-primary/10 text-primary border-primary/20 text-xs self-start sm:self-auto"
              >
                <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                Menganalisis...
              </Badge>
            )}
          </div>

          {aiLoading && (
            <div className="space-y-3">
              <div className="flex flex-col items-center gap-3 py-4">
                <Loader2 className="w-8 h-8 text-primary animate-spin" />
                <p className="text-sm text-muted-foreground">
                  Model AI sedang mengekstrak metadata dari dokumen...
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="p-3 rounded-xl bg-muted/40 border border-border/60 animate-pulse space-y-2">
                    <div className="h-2.5 w-1/2 rounded bg-muted-foreground/20" />
                    <div className="h-4 w-3/4 rounded bg-muted-foreground/20" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {aiError && !aiLoading && (
            <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-4 text-sm text-destructive space-y-2">
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="w-4 h-4" />
                Saran AI Gagal
              </div>
              <p className="text-xs">{aiError}</p>
              <p className="text-xs text-muted-foreground">
                Anda tetap dapat mengisi metadata secara manual di langkah berikutnya.
              </p>
            </div>
          )}

          {!aiLoading && !aiError && (() => {
            const fields = [
              { label: "Nomor Surat Terdeteksi:", value: metadata.documentNumber, mono: true },
              { label: "Nama Pemohon:", value: metadata.applicantName, mono: false },
              { label: "NIK Terdeteksi:", value: metadata.applicantNik, mono: true },
              { label: "Tanggal Dokumen:", value: metadata.date, mono: false },
              { label: "Tahun:", value: metadata.year, mono: false },
              { label: "Tag / Kata Kunci:", value: metadata.tags, mono: false },
            ].filter((f) => f.value && f.value.trim() !== "")

            const titleValue = metadata.title?.trim()

            return (
              <div className="space-y-3 text-xs">
                {titleValue && (
                  <div className="p-3 rounded-xl bg-primary/5 border border-primary/20">
                    <span className="text-[11px] text-primary font-semibold">Judul Dokumen Terdeteksi:</span>
                    <p className="font-bold text-foreground mt-0.5 text-sm leading-snug">{titleValue}</p>
                  </div>
                )}
                {fields.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {fields.map((f) => (
                      <div key={f.label} className="p-3 rounded-xl bg-muted/40 border border-border/60">
                        <span className="text-[11px] text-muted-foreground font-semibold">{f.label}</span>
                        <p className={`font-bold text-foreground mt-0.5 text-sm${f.mono ? " font-mono" : ""}`}>{f.value}</p>
                      </div>
                    ))}
                  </div>
                )}
                {metadata.description?.trim() && (
                  <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
                    <span className="text-[11px] text-muted-foreground font-semibold">Ringkasan / Deskripsi:</span>
                    <p className="text-foreground mt-0.5 leading-relaxed">{metadata.description}</p>
                  </div>
                )}
                {!titleValue && fields.length === 0 && !metadata.description?.trim() && (
                  <div className="text-center py-4 text-muted-foreground text-xs">
                    AI tidak dapat mengekstrak metadata dari teks OCR ini. Silakan isi metadata secara manual.
                  </div>
                )}
              </div>
            )
          })()}

          {!aiLoading && ocrError && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 text-xs text-amber-700 space-y-2">
              <p className="font-semibold">Peringatan OCR Service</p>
              <p>{ocrError}</p>
              <p className="text-muted-foreground">
                Pastikan OCR service berjalan:{" "}
                <code className="font-mono bg-muted px-1 rounded">
                  python python/ocr_service.py
                </code>
              </p>
              {activeJobId && (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs rounded-xl"
                  onClick={() => {
                    setOcrError(null)
                    setOcrProgress(5)
                    fetch(`/api/upload-jobs/${activeJobId}/process`, { method: "PUT" })
                      .then(r => r.json())
                      .then(d => { if (d.success) startPolling(activeJobId) })
                      .catch(() => {})
                  }}
                >
                  <RotateCcw className="w-3.5 h-3.5 mr-1" />
                  Coba Lagi
                </Button>
              )}
            </div>
          )}

          {!aiLoading && ocrText && (
            <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 text-xs font-mono text-muted-foreground space-y-2">
              <div className="flex items-center gap-2">
                <p className="text-[11px] font-bold text-primary font-sans">Cuplikan Teks OCR Asli:</p>
                {ocrEngine && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-sans font-semibold">
                    {ocrEngine}
                  </span>
                )}
              </div>
              &ldquo;{ocrText.slice(0, 400)}{ocrText.length > 400 ? "…" : ""}&rdquo;
            </div>
          )}

          {/* Warn on step 3 when a file was lost after page refresh AND not accessible via tempPath */}
          {uploadedFile && !uploadedFile.rawFile && !uploadedFile.tempPath && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                File <strong>{uploadedFile.name}</strong> perlu dilampirkan ulang di langkah berikutnya karena halaman di-refresh. Saran AI dan metadata Anda tersimpan.
              </span>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleReset}
              className="text-xs rounded-xl"
            >
              <ArrowLeft className="w-3.5 h-3.5 mr-1" />
              Upload Ulang
            </Button>

            <div className="flex items-center gap-2">
              {aiError && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchAiSuggestions(ocrText)}
                  className="text-xs rounded-xl"
                  disabled={aiLoading}
                >
                  <RotateCcw className="w-3.5 h-3.5 mr-1" />
                  Coba Lagi
                </Button>
              )}
              <Button
                onClick={() => setCurrentStep(4)}
                disabled={aiLoading}
                className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold gap-1.5"
              >
                Periksa & Edit Metadata
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* STEP 4: REVIEW & EDIT METADATA FORM */}
      {currentStep === 4 && (
        <Card className="rounded-2xl border border-border/80 shadow-sm animate-slide-in-up overflow-hidden">
          {/* Card header */}
          <div className="flex items-center justify-between border-b border-border/70 px-6 py-4">
            <div>
              <h3 className="text-base font-bold text-foreground">Review &amp; Konfirmasi Metadata</h3>
              <p className="text-xs text-muted-foreground">
                Periksa kembali kelengkapan formulir sebelum berkas resmi diarsipkan.
              </p>
            </div>
            <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20 text-xs shrink-0">
              Tahap Review
            </Badge>
          </div>

          {/* Two-column body: preview (left) + form (right) */}
          <div className="flex flex-col lg:flex-row min-h-0">

            {/* LEFT: File Preview */}
            <div className="lg:w-[42%] lg:border-r border-border/70 flex flex-col bg-muted/20">
              <div className="px-4 py-2.5 border-b border-border/60 flex items-center gap-2">
                <FileText className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <span className="text-xs font-semibold text-muted-foreground truncate">
                  {uploadedFile?.name ?? "Pratinjau Berkas"}
                </span>
                {uploadedFile?.size && (
                  <span className="ml-auto text-[10px] text-muted-foreground shrink-0">
                    {uploadedFile.size}
                  </span>
                )}
              </div>

              <div className="relative" style={{ minHeight: "520px" }}>
                {previewObjectUrl ? (
                  uploadedFile?.type === "PDF" ? (
                    <iframe
                      src={previewObjectUrl}
                      className="absolute inset-0 w-full h-full border-0"
                      title="Pratinjau PDF"
                    />
                  ) : ["JPG", "JPEG", "PNG", "WEBP", "BMP", "TIFF", "TIF", "GIF"].includes(uploadedFile?.type ?? "") ? (
                    <div className="absolute inset-0 flex items-center justify-center p-4 overflow-auto bg-muted/30">
                      <img
                        src={previewObjectUrl}
                        alt="Pratinjau berkas"
                        className="max-w-full max-h-full object-contain rounded-xl shadow-md"
                      />
                    </div>
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-muted-foreground bg-muted/20 p-6">
                      <FileText className="w-16 h-16 opacity-30" />
                      <div className="text-center space-y-2">
                        <p className="text-sm font-semibold">{uploadedFile?.name}</p>
                        <p className="text-xs">
                          File {uploadedFile?.type} berhasil diunggah
                        </p>
                        {uploadedFile?.size && (
                          <p className="text-xs text-muted-foreground">Ukuran: {uploadedFile.size}</p>
                        )}
                        <div className="pt-2">
                          <a
                            href={previewObjectUrl}
                            download={uploadedFile?.name}
                            className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Unduh untuk Pratinjau
                          </a>
                        </div>
                      </div>
                    </div>
                  )
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-muted-foreground">
                    <FileText className="w-12 h-12 opacity-20" />
                    <p className="text-xs">Tidak ada berkas tersedia</p>
                    {uploadedFile && (
                      <label className="cursor-pointer">
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png,.docx,.doc,.xlsx,.xls,.webp,.tiff,.tif,.bmp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0]
                            if (!f) return
                            setUploadedFile((prev) => prev ? { ...prev, rawFile: f } : prev)
                          }}
                        />
                        <span className="text-xs px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">
                          Lampirkan Ulang
                        </span>
                      </label>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT: Metadata Form */}
            <div className="flex-1 overflow-y-auto">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  handleSaveDocument()
                }}
                className="p-6 space-y-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5 md:col-span-2">
                    <Label className="text-xs font-semibold">Judul / Nama Dokumen Arsip</Label>
                    <Input
                      value={metadata.title}
                      onChange={(e) => setMetadata({ ...metadata, title: e.target.value })}
                      placeholder="Contoh: Surat Keterangan Domisili Usaha..."
                      className="rounded-xl text-xs sm:text-sm bg-background"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Nomor Surat</Label>
                    <Input
                      value={metadata.documentNumber}
                      onChange={(e) => setMetadata({ ...metadata, documentNumber: e.target.value })}
                      placeholder="Contoh: 503/089/Kel.XXX/II/2025"
                      className="rounded-xl text-xs sm:text-sm bg-background font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">
                      Kategori Dokumen <span className="text-destructive">*</span>
                    </Label>
                    <Select
                      value={metadata.category}
                      onValueChange={(v) => setMetadata({ ...metadata, category: v, classificationCode: "" })}
                    >
                      <SelectTrigger className="rounded-xl text-xs sm:text-sm bg-background">
                        <SelectValue placeholder="Pilih kategori..." />
                      </SelectTrigger>
                      <SelectContent>
                        {availableCategories.length === 0 ? (
                          <div className="px-3 py-4 text-xs text-muted-foreground text-center">
                            Belum ada kategori. Tambahkan di halaman Admin.
                          </div>
                        ) : (
                          availableCategories.map((cat) => (
                            <SelectItem key={cat.id} value={cat.name} className="text-xs">
                              [{cat.code}] {cat.name}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  </div>

                  {(() => {
                    const selectedCat = availableCategories.find((c) => c.name === metadata.category)
                    const codes = selectedCat?.classificationCodes ?? []
                    return (
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold">
                          Kode Klasifikasi
                          {metadata.category && codes.length === 0 && (
                            <span className="ml-1.5 font-normal text-muted-foreground">(tidak ada kode)</span>
                          )}
                        </Label>
                        <Select
                          value={metadata.classificationCode}
                          onValueChange={(v) => setMetadata({ ...metadata, classificationCode: v })}
                          disabled={codes.length === 0}
                        >
                          <SelectTrigger className="rounded-xl text-xs sm:text-sm bg-background font-mono disabled:opacity-50">
                            <SelectValue placeholder={codes.length === 0 ? "—" : "Pilih kode klasifikasi..."} />
                          </SelectTrigger>
                          <SelectContent>
                            {codes.map((cc) => (
                              <SelectItem key={cc.id} value={cc.code} className="text-xs font-mono">
                                {cc.code}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )
                  })()}

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Nama Pemohon <span className="font-normal text-muted-foreground">(opsional)</span></Label>
                    <Input
                      value={metadata.applicantName}
                      onChange={(e) => setMetadata({ ...metadata, applicantName: e.target.value })}
                      placeholder="Nama lengkap pemohon"
                      className="rounded-xl text-xs sm:text-sm bg-background"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">NIK Pemohon <span className="font-normal text-muted-foreground">(opsional)</span></Label>
                    <Input
                      value={metadata.applicantNik}
                      onChange={(e) => setMetadata({ ...metadata, applicantNik: e.target.value })}
                      placeholder="16 digit NIK"
                      className="rounded-xl text-xs sm:text-sm bg-background font-mono"
                      maxLength={16}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Tanggal Surat &amp; Tahun</Label>
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        value={metadata.date}
                        onChange={(e) => setMetadata({ ...metadata, date: e.target.value })}
                        placeholder="14 Februari 2025"
                        className="rounded-xl text-xs bg-background"
                      />
                      <Input
                        value={metadata.year}
                        onChange={(e) => setMetadata({ ...metadata, year: e.target.value })}
                        placeholder="2025"
                        className="rounded-xl text-xs bg-background"
                        maxLength={4}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5 md:col-span-2">
                    <Label className="text-xs font-semibold">Keterangan / Keperluan Surat</Label>
                    <Textarea
                      value={metadata.description}
                      onChange={(e) => setMetadata({ ...metadata, description: e.target.value })}
                      rows={2}
                      placeholder="Ringkasan keperluan dokumen..."
                      className="rounded-xl text-xs sm:text-sm bg-background resize-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Lokasi Simpan</Label>
                    <Input
                      value={metadata.storageLocation}
                      onChange={(e) => setMetadata({ ...metadata, storageLocation: e.target.value })}
                      placeholder="Rak Digital / 2025 / SKU / 503-089"
                      className="rounded-xl text-xs sm:text-sm bg-background font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Tag</Label>
                    <Input
                      value={metadata.tags}
                      onChange={(e) => setMetadata({ ...metadata, tags: e.target.value })}
                      placeholder="Tag dipisah koma"
                      className="rounded-xl text-xs sm:text-sm bg-background"
                    />
                  </div>
                </div>

                {/* Warn when a non-scanned file was lost after page refresh AND not accessible via tempPath */}
                {uploadedFile && !uploadedFile.rawFile && !uploadedFile.tempPath && (
                  <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      File <strong>{uploadedFile.name}</strong> perlu dilampirkan ulang karena halaman di-refresh. Metadata Anda tersimpan — klik &ldquo;Ganti Berkas&rdquo; untuk memilih file lagi.
                    </span>
                  </div>
                )}

                {saveError && (
                  <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-3 text-xs text-destructive flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{saveError}</span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-4 border-t border-border/70">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentStep(aiSuggestEnabled ? 3 : 1)}
                    className="text-xs rounded-xl"
                    disabled={saveLoading}
                  >
                    <ArrowLeft className="w-3.5 h-3.5 mr-1" />
                    {aiSuggestEnabled ? "Kembali ke Saran AI" : "Ganti Berkas"}
                  </Button>

                  <Button
                    type="submit"
                    disabled={saveLoading}
                    className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold gap-1.5 shadow-md"
                  >
                    {saveLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Menyimpan &amp; Membuat Embedding...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Arsipkan Dokumen
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </Card>
      )}
      {/* STEP 5: SUCCESS */}
      {currentStep === 5 && (
        <Card className="p-8 sm:p-10 rounded-3xl border border-emerald-500/30 bg-gradient-to-b from-card via-card to-emerald-500/5 shadow-xl text-center max-w-xl mx-auto space-y-5 animate-slide-in-up">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto shadow-sm ring-4 ring-emerald-500/20">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold text-foreground">Dokumen Berhasil Diarsipkan!</h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Dokumen telah resmi tersimpan di database dengan embedding semantik untuk pencarian AI.
            </p>
            {savedDocId && (
              <p className="text-[11px] font-mono text-muted-foreground">
                ID: {savedDocId}
              </p>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-muted/40 border border-border/70 text-left text-xs space-y-2">
            <div className="flex justify-between items-center pb-2 border-b border-border/60">
              <span className="font-semibold text-foreground">{metadata.title}</span>
              <Badge className="bg-emerald-600 text-white text-[10px]">v1.0 Terarsip</Badge>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
              <div>
                No: <strong className="text-foreground font-mono">{metadata.documentNumber}</strong>
              </div>
              <div>
                Pemohon: <strong className="text-foreground">{metadata.applicantName}</strong>
              </div>
              <div>
                Kategori: <span className="text-foreground">{metadata.category}</span>
              </div>
              {metadata.classificationCode && (
                <div>
                  Kode Klasifikasi: <span className="text-foreground font-mono">{metadata.classificationCode}</span>
                </div>
              )}
              <div>
                Lokasi: <span className="text-primary font-mono">{metadata.storageLocation}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              onClick={handleReset}
              variant="outline"
              className="rounded-xl text-xs font-semibold gap-1.5 w-full sm:w-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Upload Dokumen Baru
            </Button>
            <Link href="/search">
              <Button className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold gap-1.5 w-full sm:w-auto">
                <Sparkles className="w-3.5 h-3.5" />
                Cari via Semantic Search
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        </Card>
      )}

      {/* Camera Scan Dialog */}
      <ScanDialog
        open={scanDialogOpen}
        onOpenChange={setScanDialogOpen}
        onComplete={handleScanComplete}
      />
    </div>
  )
}
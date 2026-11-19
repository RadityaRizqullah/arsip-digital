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
  ChevronRight,
  Clock,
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
// Stores the active job ID in localStorage, scoped per-user to prevent cross-user leakage.
// Key format: upload_active_job_id_<userId>
function jobIdKey(userId: string) {
  return `upload_active_job_id_${userId}`
}
// IndexedDB cache key for the in-progress file, scoped per-user.
function fileCacheKey(userId: string) {
  return `upload_workflow_file_${userId}`
}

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

const OCR_TIPS = [
  {
    title: "Akurasi OCR Maksimal",
    desc: "Dokumen beresolusi 300 DPI dengan kontras tinggi menghasilkan akurasi ekstraksi karakter terbaik.",
  },
  {
    title: "Deteksi Entitas Cerdas",
    desc: "Pipeline OCR secara otomatis mengekstrak Nomor Surat, NIK 16 digit, dan Nama Pemohon.",
  },
  {
    title: "Pemrosesan Aman & Terenkripsi",
    desc: "Seluruh berkas diproses di server lokal tanpa pihak ketiga, menjaga kerahasiaan data warga.",
  },
  {
    title: "Penataan Metadata AI",
    desc: "Setelah ekstraksi selesai, AI akan merekomendasikan kategori dan ringkasan isi dokumen.",
  },
  {
    title: "Pencarian Semantik Cepat",
    desc: "Teks yang diekstrak akan diindeks dengan embedding vektor untuk penelusuran kata kunci dan konteks.",
  },
]

const OCR_STAGES = [
  {
    id: 1,
    title: "Pra-pemrosesan Citra",
    desc: "Koreksi rotasi, filter denoising & peningkatan kontras citra",
    min: 0,
    done: 25,
  },
  {
    id: 2,
    title: "Segmentasi Layout & Blok Teks",
    desc: "Mendeteksi posisi paragraf, tabel, stempel, dan tanda tangan",
    min: 25,
    done: 55,
  },
  {
    id: 3,
    title: "Ekstraksi Karakter (OCR Engine)",
    desc: "Membaca teks alfabet, nomor registrasi surat & data warga",
    min: 55,
    done: 85,
  },
  {
    id: 4,
    title: "Normalisasi & Persiapan AI",
    desc: "Menyusun struktur hasil ekstraksi untuk analisis cerdas",
    min: 85,
    done: 100,
  },
]

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`
}

export function UploadWorkflow() {
  // ── Hydration-safe snapshot loading ──────────────────────────────────────
  // All state is initialised from SSR-safe defaults on the first render.
  // After mount we: (1) read sessionStorage for fast restore, (2) fetch the
  // active DB job for cross-session/cross-device restore.
  const [mounted, setMounted] = useState(false)

  // Current authenticated user ID — used to scope localStorage and IndexedDB
  // keys so upload state never leaks between users on the same browser.
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const currentUserIdRef = useRef<string | null>(null)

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
    function restoreFromSessionStorage(userId: string) {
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
          getFileFromCache(fileCacheKey(userId))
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
          getFileFromCache(fileCacheKey(userId))
            .then(cached => { if (cached) setUploadedFile(prev => (prev ? { ...prev, rawFile: cached } : null)) })
            .catch(() => {})
        })
      }
    }

    // ── Primary: fetch user ID, then restore from DB job ─────────────────────
    // User ID is fetched first so localStorage and IndexedDB keys are scoped
    // per-user — prevents cross-user leakage on shared browsers.
    fetch("/api/me")
      .then(r => r.json())
      .then(meData => {
        const userId: string = meData.success ? meData.user.id : "anonymous"
        setCurrentUserId(userId)
        currentUserIdRef.current = userId

        // Clean up the legacy unscoped key (migration: first login after deploy)
        try {
          const legacyKey = "upload_active_job_id"
          const legacyJobId = localStorage.getItem(legacyKey)
          if (legacyJobId) localStorage.removeItem(legacyKey)
        } catch {}

        // ── Apply a fetched job record to wizard state ──────────────────────
        // Shared by both the localStorage path and the server-query fallback.
        function restoreFromJob(job: Record<string, unknown>, jobId: string) {
          const dbStatus = job.status as string

          // Completed jobs are done — clear and start fresh
          if (dbStatus === "completed") { clearActiveJob(); restoreFromSessionStorage(userId); return }

          // Pin job ID into localStorage so page-refresh restore works
          try { localStorage.setItem(jobIdKey(userId), jobId) } catch {}
          setActiveJobId(jobId)

          const fileStorageUrl = job.filePath
            ? `/api/storage/${(job.filePath as string).split("/").map(encodeURIComponent).join("/")}`
            : null

          setUploadedFile({
            name: (job.originalName as string) || "document",
            size: (job.fileSize as string) || "",
            type: (job.fileType as string) || "",
            tempPath: job.filePath as string,
            ...(fileStorageUrl ? { previewUrl: fileStorageUrl } : {}),
          })

          if (job.extractedText) { setOcrText(job.extractedText as string); setOcrProgress(100) }
          if (job.ocrEngine) setOcrEngine(job.ocrEngine as string)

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

          if (job.finalMetadata) {
            const f = job.finalMetadata as Record<string, string>
            setMetadata(prev => ({ ...prev, ...f }))
          }

          if (dbStatus === "processing_ocr" || dbStatus === "queued" || dbStatus === "processing_ai") {
            setCurrentStep(2)
            setOcrProgress(dbStatus === "processing_ai" ? 60 : 20)
            startPolling(jobId)
          } else if (dbStatus === "awaiting_review") {
            setCurrentStep(job.currentStep as UploadStep)
          } else if (dbStatus === "failed") {
            setCurrentStep(job.currentStep as UploadStep)
            setOcrError((job.errorMessage as string) ?? "Terjadi kesalahan saat memproses dokumen.")
          } else if (dbStatus === "uploaded") {
            setCurrentStep(2)
            setOcrProgress(5)
            fetch(`/api/upload-jobs/${jobId}/process`, { method: "POST" })
              .then(r => r.json())
              .then(pd => { if (pd.success) startPolling(jobId) })
              .catch(() => {})
          } else {
            setCurrentStep(1)
          }
        }

        // ── Try localStorage first (fastest — survives page close) ──────────
        let storedJobId: string | null = null
        try { storedJobId = localStorage.getItem(jobIdKey(userId)) } catch {}

        if (storedJobId) {
          fetch(`/api/upload-jobs/${storedJobId}`)
            .then(r => r.json())
            .then(d => {
              if (!d.success || !d.job) {
                // Stored ID is stale — clear it and query server for any resumable job
                try { localStorage.removeItem(jobIdKey(userId)) } catch {}
                queryServerForResumableJob(userId, restoreFromJob)
                return
              }
              restoreFromJob(d.job as Record<string, unknown>, storedJobId!)
            })
            .catch(() => restoreFromSessionStorage(userId))
          return
        }

        // ── No localStorage entry — query server (handles post-logout re-login) ─
        queryServerForResumableJob(userId, restoreFromJob)

        function queryServerForResumableJob(
          uid: string,
          onJob: (job: Record<string, unknown>, jobId: string) => void,
        ) {
          fetch("/api/upload-jobs?limit=1")
            .then(r => r.json())
            .then(d => {
              if (d.success && Array.isArray(d.jobs) && d.jobs.length > 0) {
                onJob(d.jobs[0] as Record<string, unknown>, d.jobs[0].id as string)
              } else {
                restoreFromSessionStorage(uid)
              }
            })
            .catch(() => restoreFromSessionStorage(uid))
        }
      })
      .catch(() => {
        // /api/me failed — still try session storage restore without user scoping
        restoreFromSessionStorage("anonymous")
      })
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
    try {
      const uid = currentUserIdRef.current
      if (uid) localStorage.removeItem(jobIdKey(uid))
    } catch {}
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

  // ── Perceived wait optimizer states for Step 2 (Scanning OCR) ─────────
  const [displayProgress, setDisplayProgress] = useState(0)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [tipIndex, setTipIndex] = useState(0)

  // Keep displayProgress in sync with real ocrProgress jumps
  useEffect(() => {
    if (currentStep !== 2) {
      setDisplayProgress(ocrProgress)
      return
    }
    setDisplayProgress((prev) => Math.max(prev, ocrProgress))
  }, [ocrProgress, currentStep])

  // Micro-progression ticker so progress bar stays active during deep backend OCR
  useEffect(() => {
    if (currentStep !== 2) return
    if (displayProgress >= 94 || ocrProgress >= 100) return

    const timer = setInterval(() => {
      setDisplayProgress((prev) => {
        if (prev >= 94) return prev
        const increment = prev < 35 ? 1.4 : prev < 70 ? 0.7 : 0.3
        return Math.min(94, +(prev + increment).toFixed(1))
      })
    }, 350)
    return () => clearInterval(timer)
  }, [currentStep, displayProgress, ocrProgress])

  // Track elapsed scanning time
  useEffect(() => {
    if (currentStep !== 2) {
      setElapsedSeconds(0)
      return
    }
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [currentStep])

  // Rotate informative archival tips every 4s
  useEffect(() => {
    if (currentStep !== 2) return
    const timer = setInterval(() => {
      setTipIndex((prev) => (prev + 1) % OCR_TIPS.length)
    }, 4000)
    return () => clearInterval(timer)
  }, [currentStep])

  const effectiveProgress = useMemo(() => {
    return ocrProgress >= 100 ? 100 : Math.round(displayProgress)
  }, [ocrProgress, displayProgress])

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
      const uid = currentUserIdRef.current
      if (uid) localStorage.setItem(jobIdKey(uid), jobId)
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
    // IndexedDB key is user-scoped to prevent cross-user file leakage on shared browsers.
    const cacheKey = fileCacheKey(currentUserIdRef.current ?? "anonymous")
    saveFileToCache(cacheKey, file).catch(() => {})

    const formData = new FormData()
    formData.append("file", file)

    fetch("/api/upload-jobs", { method: "POST", body: formData })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          const jobId: string = data.jobId
          // Persist job ID so it survives page closes, scoped to current user
          try {
            const uid = currentUserIdRef.current
            if (uid) localStorage.setItem(jobIdKey(uid), jobId)
          } catch {}
          setActiveJobId(jobId)
          setUploadedFile({
            name: file.name,
            size: formatFileSize(file.size),
            type: ext === "JPEG" ? "JPG" : ext,
            rawFile: file,
            tempPath: data.filePath,  // API returns filePath, not filename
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
    }, 650)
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
        clearFileCache(fileCacheKey(currentUserIdRef.current ?? "anonymous")).catch(() => {})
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
      clearFileCache(fileCacheKey(currentUserIdRef.current ?? "anonymous")).catch(() => {})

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
    clearFileCache(fileCacheKey(currentUserIdRef.current ?? "anonymous")).catch(() => {})
    setCurrentStep(1)
    setUploadedFile(null)
    setOcrProgress(0)
    setDisplayProgress(0)
    setElapsedSeconds(0)
    setTipIndex(0)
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
    { num: 1, label: "Upload Berkas", subtitle: "Pilih Dokumen", icon: UploadCloud },
    { num: 2, label: "Scanning OCR", subtitle: "Ekstraksi Teks", icon: ScanLine },
    { num: 3, label: "Saran AI", subtitle: "Prediksi Metadata", icon: Sparkles },
    { num: 4, label: "Review Form", subtitle: "Koreksi & Validasi", icon: FileText },
    { num: 5, label: "Selesai Arsip", subtitle: "Penyimpanan", icon: CheckCircle2 },
  ]

  return (
    <div className="space-y-6">
      {/* 5-Step Wizard Stepper */}
      <Card className="p-3 sm:p-4 rounded-xl border border-border/80 shadow-2xs bg-card">
        {/* Top Header Row with current step indicator and progress metric */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 mb-3 border-b border-border/60 gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-foreground">
              Langkah {currentStep} dari 5:
            </span>
            <span className="text-xs font-bold text-primary">
              {stepsHeader[currentStep - 1]?.label}
            </span>
            {currentStep === 2 && (
              <Badge variant="outline" className="bg-primary/10 text-primary border-primary/25 text-[10px] animate-pulse">
                Ekstraksi Berjalan
              </Badge>
            )}
            {currentStep === 3 && aiLoading && (
              <Badge variant="outline" className="bg-primary/10 text-primary border-primary/25 text-[10px] animate-pulse">
                Analisis AI Berjalan
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2.5 self-end sm:self-auto">
            <span className="text-[11px] text-muted-foreground font-mono">
              Alur Pengarsipan: {Math.round((currentStep / 5) * 100)}%
            </span>
            <div className="w-20 sm:w-28 h-1.5 bg-muted rounded-full overflow-hidden border border-border/40">
              <div
                className="bg-primary h-full transition-all duration-300 rounded-full"
                style={{ width: `${(currentStep / 5) * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* Stepper items with connected chevron indicators */}
        <div className="flex items-center justify-between overflow-x-auto pb-1 gap-1.5 sm:gap-2">
          {stepsHeader.map((step, idx) => {
            const Icon = step.icon
            const isCompleted = currentStep > step.num
            const isCurrent = currentStep === step.num
            const isSkipped = step.num === 3 && !aiSuggestEnabled && currentStep > 3

            return (
              <div key={step.num} className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-1 min-w-[125px] sm:min-w-0">
                <div
                  className={`flex items-center gap-2 p-2 sm:px-3 sm:py-2 rounded-lg text-xs font-medium w-full transition-all duration-200 border ${
                    isCurrent
                      ? "bg-primary text-primary-foreground border-primary shadow-xs ring-2 ring-primary/20"
                      : isSkipped
                      ? "bg-muted/40 text-muted-foreground/50 border-dashed border-border/50 line-through"
                      : isCompleted
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25"
                      : "bg-muted/30 text-muted-foreground border-border/60"
                  }`}
                >
                  <div
                    className={`w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-bold shrink-0 transition-colors ${
                      isCurrent
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : isSkipped
                        ? "bg-muted-foreground/10 text-muted-foreground/40"
                        : isCompleted
                        ? "bg-emerald-600 text-white shadow-2xs"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    ) : (
                      <Icon className="w-3.5 h-3.5" />
                    )}
                  </div>

                  <div className="min-w-0 leading-tight">
                    <div className="font-semibold truncate text-[11px] sm:text-xs">
                      {step.label}
                    </div>
                    <div
                      className={`text-[10px] truncate ${
                        isCurrent
                          ? "text-primary-foreground/85"
                          : isCompleted
                          ? "text-emerald-600/80 dark:text-emerald-400/80"
                          : "text-muted-foreground/70"
                      }`}
                    >
                      {isSkipped ? "Dilewati" : step.subtitle}
                    </div>
                  </div>
                </div>

                {idx < stepsHeader.length - 1 && (
                  <ChevronRight
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      currentStep > step.num
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-muted-foreground/30"
                    }`}
                  />
                )}
              </div>
            )
          })}
        </div>
      </Card>

      {/* STEP 1: UPLOAD FILE */}
      {currentStep === 1 && (
        <Card className="p-5 rounded-md border border-border bg-card shadow-2xs space-y-4">
          <div className="flex items-center gap-3 border-b border-border pb-3">
            <div className="w-8 h-8 rounded-md bg-primary/10 text-primary flex items-center justify-center">
              <UploadCloud className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Unggah Berkas Dokumen</h3>
              <p className="text-xs text-muted-foreground">
                Unggah PDF, DOCX, XLSX, JPG, atau PNG untuk diproses OCR dan diarsipkan.
              </p>
            </div>
          </div>

          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => fileInputRef.current?.click()}
            className={`relative border-2 border-dashed rounded-md p-8 text-center cursor-pointer transition-colors ${
              isDragging
                ? "border-primary bg-primary/5"
                : uploadedFile
                ? "border-emerald-500/50 bg-emerald-500/5"
                : "border-border hover:border-slate-400 dark:hover:border-slate-600 hover:bg-muted/30"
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
                <div className="w-10 h-10 rounded-md flex items-center justify-center mx-auto bg-emerald-500/10 text-emerald-600">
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
                <div className="w-12 h-12 rounded-lg bg-muted text-muted-foreground flex items-center justify-center mx-auto">
                  <UploadCloud className="w-6 h-6" />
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
        <Card className="p-4 sm:p-6 rounded-xl border border-border bg-card shadow-2xs space-y-6">
          <style>{`
            @keyframes ocrScanMove {
              0%, 100% { top: 6%; }
              50% { top: 90%; }
            }
            @keyframes ocrBeamSweep {
              0%, 100% { top: 0%; opacity: 0.12; }
              50% { top: 72%; opacity: 0.5; }
            }
            .animate-ocr-scan {
              animation: ocrScanMove 2.6s ease-in-out infinite;
            }
            .animate-ocr-sweep {
              animation: ocrBeamSweep 2.6s ease-in-out infinite;
            }
          `}</style>

          {/* Completion celebratory state if effectiveProgress === 100 */}
          {effectiveProgress >= 100 && (
            <div className="flex items-center justify-between p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-400">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <Check className="w-4 h-4 stroke-[2.5]" />
                </div>
                <div>
                  <h4 className="text-xs font-bold">Ekstraksi Karakter Berhasil Diselesaikan!</h4>
                  <p className="text-[11px] text-emerald-600/90 dark:text-emerald-400/90">
                    Menyiapkan hasil OCR untuk {aiSuggestEnabled ? "analisis saran metadata AI..." : "tahap review formulir..."}
                  </p>
                </div>
              </div>
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600 shrink-0" />
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* LEFT: Live Scanner Viewport */}
            <div className="lg:col-span-5 relative rounded-lg border border-border/80 bg-muted/25 p-4 flex flex-col items-center justify-center overflow-hidden min-h-[300px] sm:min-h-[360px]">
              {/* Dynamic laser scanline and sweep beam */}
              <div className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_15px_rgba(16,185,129,0.9)] animate-ocr-scan z-20 pointer-events-none" />
              <div className="absolute inset-x-0 h-24 bg-gradient-to-b from-emerald-500/15 via-emerald-500/5 to-transparent animate-ocr-sweep z-10 pointer-events-none" />

              {/* Top Viewport Badges */}
              <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-background/90 backdrop-blur-xs border border-border/60 text-[10px] font-medium text-foreground max-w-[65%]">
                <FileText className="w-3 h-3 text-primary shrink-0" />
                <span className="truncate">{uploadedFile?.name ?? "Dokumen"}</span>
              </div>

              <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                <span>Scanner Aktif</span>
              </div>

              {/* Document Visual or Image Preview */}
              {previewObjectUrl && ["JPG", "JPEG", "PNG", "WEBP", "BMP"].includes((uploadedFile?.type ?? "").toUpperCase()) ? (
                <div className="w-full h-full max-h-[250px] sm:max-h-[290px] flex items-center justify-center p-2 relative z-0">
                  <img
                    src={previewObjectUrl}
                    alt="Memindai dokumen"
                    className="max-h-full max-w-full object-contain rounded-md shadow-xs opacity-90"
                  />
                </div>
              ) : (
                <div className="w-full max-w-[240px] bg-card rounded-md border border-border shadow-xs p-4 space-y-3 opacity-95 relative z-0">
                  <div className="flex items-center justify-between border-b border-border/60 pb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded bg-primary/10 text-primary flex items-center justify-center">
                        <FileText className="w-3.5 h-3.5" />
                      </div>
                      <div className="text-[11px] font-bold text-foreground">
                        {uploadedFile?.type || "DOKUMEN"}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-muted-foreground">{uploadedFile?.size}</span>
                  </div>

                  {/* Simulated document lines with live recognition pulse */}
                  <div className="space-y-2 py-1">
                    <div className="h-2 bg-muted-foreground/25 rounded-sm w-3/4 animate-pulse" />
                    <div className="h-2 bg-muted-foreground/15 rounded-sm w-full" />
                    <div className="h-2 bg-muted-foreground/20 rounded-sm w-5/6" />
                    <div className="h-2 bg-primary/25 rounded-sm w-2/3" />
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div className="h-2 bg-muted-foreground/15 rounded-sm" />
                      <div className="h-2 bg-muted-foreground/20 rounded-sm" />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-border/40 flex items-center justify-between text-[9px] text-muted-foreground">
                    <span>Binerisasi Citra: Aktif</span>
                    <span className="font-mono">Resolusi 300 DPI</span>
                  </div>
                </div>
              )}

              {/* Bottom Viewport Status */}
              <div className="absolute bottom-3 inset-x-3 z-20 flex items-center justify-between px-3 py-1.5 rounded-md bg-background/90 backdrop-blur-xs border border-border/60 text-[10px] text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <ScanLine className="w-3.5 h-3.5 text-primary animate-pulse" />
                  <span>Segmentasi Teks OCR</span>
                </div>
                <span className="font-mono text-primary font-bold">{effectiveProgress}%</span>
              </div>
            </div>

            {/* RIGHT: Status, Progress Bar, Stages & Tips */}
            <div className="lg:col-span-7 space-y-4 flex flex-col justify-between">
              {/* Header with Title and Elapsed Time */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-md bg-primary/10 text-primary flex items-center justify-center">
                      <ScanLine className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">
                      {effectiveProgress >= 100
                        ? "Ekstraksi Karakter Selesai"
                        : "Memproses Dokumen & Ekstraksi Teks"}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground bg-muted/60 px-2.5 py-1 rounded-md border border-border/60 shrink-0">
                    <Clock className="w-3 h-3 text-primary" />
                    <span>Waktu: {formatElapsed(elapsedSeconds)}</span>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  {effectiveProgress >= 100
                    ? "Teks berhasil diekstrak dari dokumen. Melanjutkan alur otomatisasi..."
                    : OCR_STAGES.find((s) => effectiveProgress >= s.min && effectiveProgress < s.done)?.desc ??
                      "Membaca teks, nomor registrasi, nama warga, dan metadata..."}
                </p>
              </div>

              {/* Dynamic Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                    Progress Pemindaian
                  </span>
                  <span className="font-mono font-bold text-primary tabular-nums text-sm">
                    {effectiveProgress}%
                  </span>
                </div>
                <div className="w-full bg-muted rounded-full h-2.5 overflow-hidden border border-border/40">
                  <div
                    className="bg-primary h-full rounded-full transition-all duration-300 relative overflow-hidden"
                    style={{ width: `${effectiveProgress}%` }}
                  >
                    <div className="absolute inset-0 bg-white/20 animate-pulse" />
                  </div>
                </div>
              </div>

              {/* 4-Stage Step-by-Step Pipeline Checklist */}
              <div className="space-y-1.5 rounded-lg border border-border/70 bg-card p-3">
                <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-1">
                  Tahapan Pemrosesan Dokumen
                </div>
                <div className="grid grid-cols-1 gap-1">
                  {OCR_STAGES.map((st) => {
                    const isDone = effectiveProgress >= st.done
                    const isActive = effectiveProgress >= st.min && effectiveProgress < st.done
                    return (
                      <div
                        key={st.id}
                        className={`flex items-start gap-2.5 p-2 rounded-md text-xs transition-colors ${
                          isActive
                            ? "bg-primary/5 border border-primary/20 text-foreground"
                            : isDone
                            ? "bg-emerald-500/5 text-muted-foreground"
                            : "text-muted-foreground/60 opacity-60"
                        }`}
                      >
                        <div className="mt-0.5 shrink-0">
                          {isDone ? (
                            <div className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-2xs">
                              <Check className="w-2.5 h-2.5 stroke-[2.5]" />
                            </div>
                          ) : isActive ? (
                            <div className="w-4 h-4 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-2xs">
                              <Loader2 className="w-2.5 h-2.5 animate-spin" />
                            </div>
                          ) : (
                            <div className="w-4 h-4 rounded-full bg-muted border border-border flex items-center justify-center text-[9px] font-mono">
                              {st.id}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div
                            className={`font-semibold leading-tight text-xs ${
                              isActive ? "text-primary font-bold" : isDone ? "text-foreground" : ""
                            }`}
                          >
                            {st.title}
                          </div>
                          <div className="text-[10px] text-muted-foreground truncate mt-0.5">
                            {st.desc}
                          </div>
                        </div>
                        {isDone && (
                          <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                            Selesai
                          </span>
                        )}
                        {isActive && (
                          <span className="text-[10px] font-medium text-primary shrink-0 animate-pulse">
                            Sedang Berjalan...
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Perceived Wait Reducer: Rotating Informational Tips Card */}
              <div className="p-3 rounded-lg bg-muted/40 border border-border/60 flex items-start gap-2.5 text-xs">
                <div className="w-6 h-6 rounded bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-foreground text-[11px] flex items-center gap-1.5">
                    <span>Info Sistem:</span>
                    <span className="text-primary font-medium">{OCR_TIPS[tipIndex].title}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                    {OCR_TIPS[tipIndex].desc}
                  </p>
                </div>
              </div>

              {/* Error handling or cancellation action */}
              {ocrError ? (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-xs text-destructive space-y-2">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <AlertCircle className="w-4 h-4" />
                    Peringatan Pemrosesan OCR
                  </div>
                  <p className="text-xs">{ocrError}</p>
                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => runOcrAndProceed()}
                      className="text-xs h-7 rounded-lg"
                    >
                      <RotateCcw className="w-3 h-3 mr-1" />
                      Coba Lagi
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleReset}
                      className="text-xs h-7 rounded-lg text-muted-foreground"
                    >
                      Batal &amp; Upload Ulang
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 border-t border-border/50">
                  <span>Proses berlangsung di latar belakang secara aman.</span>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="text-[11px] text-muted-foreground hover:text-foreground underline underline-offset-2 transition-colors cursor-pointer"
                  >
                    Batalkan Proses
                  </button>
                </div>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* STEP 3: AI SUGGESTIONS */}
      {currentStep === 3 && (
        <Card className="p-5 rounded-md border border-border bg-card shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-md bg-primary/10 text-primary flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">Saran Metadata AI</h3>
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
        <Card className="rounded-md border border-border bg-card shadow-2xs overflow-hidden">
          {/* Card header */}
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Review &amp; Konfirmasi Metadata</h3>
              <p className="text-xs text-muted-foreground">
                Periksa kembali kelengkapan formulir sebelum berkas resmi diarsipkan.
              </p>
            </div>
            <Badge variant="outline" className="bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20 text-xs shrink-0 font-mono">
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
        <Card className="p-6 sm:p-8 rounded-md border border-border bg-card shadow-2xs text-center max-w-lg mx-auto space-y-4">
          <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-500/20">
            <CheckCircle2 className="w-6 h-6" />
          </div>

          <div className="space-y-1">
            <h2 className="text-lg font-bold text-foreground">Dokumen Berhasil Diarsipkan</h2>
            <p className="text-xs text-muted-foreground">
              Dokumen telah resmi tersimpan di database dengan embedding semantik untuk pencarian AI.
            </p>
            {savedDocId && (
              <p className="text-[11px] font-mono text-muted-foreground">
                ID: {savedDocId}
              </p>
            )}
          </div>

          <div className="p-3.5 rounded-md bg-muted/40 border border-border text-left text-xs space-y-2">
            <div className="flex justify-between items-center pb-2 border-b border-border">
              <span className="font-semibold text-foreground">{metadata.title}</span>
              <Badge className="bg-emerald-600 text-white text-[10px] font-mono">v1.0 Terarsip</Badge>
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
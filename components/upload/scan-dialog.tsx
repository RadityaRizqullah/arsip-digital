"use client"

/**
 * ScanDialog — QR-code camera scan modal
 *
 * Flow:
 *   1. User clicks "Scan Kamera" → dialog opens → POST /api/scan/session
 *   2. Dialog renders a QR code pointing to the phone capture URL (served by
 *      the Python OCR microservice).
 *   3. User scans QR with phone → phone opens the web page → takes photo →
 *      POSTs image to the OCR service directly.
 *   4. This dialog polls GET /api/scan/session?id=<id> until status="captured".
 *   5. Once captured: POST /api/scan/process → crop + OCR → calls onComplete
 *      with the same OCR result shape as a regular file upload.
 */

import { useState, useEffect, useRef, useCallback } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  QrCode,
  Camera,
  Loader2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  X,
  ScanLine,
  Smartphone,
  Zap,
} from "lucide-react"

// ---------------------------------------------------------------------------
// QR-code renderer — uses the qrcode library if available, otherwise falls
// back to a free QR API (no dependency needed at build time).
// ---------------------------------------------------------------------------

interface QRCodeProps {
  url: string
  size?: number
}

function QRCodeImage({ url, size = 220 }: QRCodeProps) {
  // Use Google Charts QR API — works offline-free, no extra npm dep
  const apiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(url)}&ecc=M&margin=2`
  return (
    <img
      src={apiUrl}
      alt="QR Code"
      width={size}
      height={size}
      className="rounded-lg border border-border shadow-sm"
      style={{ imageRendering: "pixelated" }}
    />
  )
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ScanResult {
  text: string
  ocr_engine: string
  avg_confidence?: number
  filename: string
  fileUrl: string
  fileType: string
  fileSizeKb: number
  storagePath: string
  processedImageB64?: string
}

interface ScanDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called when scan + OCR succeeds. */
  onComplete: (result: ScanResult) => void
}

type ScanStep =
  | "idle"
  | "creating"        // POSTing to /api/scan/session
  | "waiting"         // Polling — phone hasn't taken a photo yet
  | "captured"        // Image received — processing
  | "processing"      // OCR in progress
  | "done"
  | "error"

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ScanDialog({ open, onOpenChange, onComplete }: ScanDialogProps) {
  const [step, setStep] = useState<ScanStep>("idle")
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [captureUrl, setCaptureUrl] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [processedImageB64, setProcessedImageB64] = useState<string | null>(null)

  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  // Stop polling on close / unmount
  const stopPolling = useCallback(() => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current)
      pollIntervalRef.current = null
    }
  }, [])

  // Reset all state when dialog closes
  useEffect(() => {
    if (!open) {
      stopPolling()
      setStep("idle")
      setSessionId(null)
      setCaptureUrl(null)
      setErrorMsg(null)
      setProcessedImageB64(null)
    }
  }, [open, stopPolling])

  // ── Step 1: Create session ───────────────────────────────────────────────
  const startSession = useCallback(async () => {
    setStep("creating")
    setErrorMsg(null)
    setSessionId(null)
    setCaptureUrl(null)
    stopPolling()

    try {
      const res = await fetch("/api/scan/session", { method: "POST" })
      const data = await res.json()

      if (!res.ok || !data.success) {
        throw new Error(data.error ?? "Failed to create scan session")
      }

      if (!mountedRef.current) return
      setSessionId(data.sessionId)
      setCaptureUrl(data.captureUrl)
      setStep("waiting")

      // ── Step 2: Poll for image ─────────────────────────────────────────
      pollIntervalRef.current = setInterval(async () => {
        if (!mountedRef.current) return
        try {
          const pollRes = await fetch(`/api/scan/session?id=${data.sessionId}`)
          const pollData = await pollRes.json()

          if (!pollRes.ok || !pollData.success) {
            stopPolling()
            setStep("error")
            setErrorMsg(pollData.error ?? "Session expired or not found")
            return
          }

          if (pollData.status === "captured") {
            stopPolling()
            await processSession(data.sessionId)
          }
        } catch {
          // Network blip — keep polling
        }
      }, 2000)
    } catch (err) {
      if (!mountedRef.current) return
      setStep("error")
      setErrorMsg(err instanceof Error ? err.message : String(err))
    }
  }, [stopPolling])

  // ── Step 3: Process (crop + OCR) ────────────────────────────────────────
  const processSession = useCallback(async (sid: string) => {
    if (!mountedRef.current) return
    setStep("processing")

    try {
      const res = await fetch("/api/scan/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: sid, enhance: true }),
      })
      const data = await res.json()

      if (!mountedRef.current) return

      if (!res.ok || !data.success) {
        setStep("error")
        setErrorMsg(data.error ?? "Failed to process scan")
        return
      }

      setProcessedImageB64(data.processedImageB64 ?? null)
      setStep("done")

      // Propagate result to parent workflow
      onComplete({
        text: data.text,
        ocr_engine: data.ocr_engine,
        avg_confidence: data.avg_confidence,
        filename: data.filename,
        fileUrl: data.fileUrl,
        fileType: data.fileType ?? "PNG",
        fileSizeKb: data.fileSizeKb ?? 0,
        storagePath: data.storagePath,
        processedImageB64: data.processedImageB64,
      })
    } catch (err) {
      if (!mountedRef.current) return
      setStep("error")
      setErrorMsg(err instanceof Error ? err.message : String(err))
    }
  }, [onComplete])

  // Auto-start when dialog opens
  useEffect(() => {
    if (open && step === "idle") {
      startSession()
    }
  }, [open, step, startSession])

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Camera className="w-4 h-4 text-primary" />
            Scan Dokumen via Kamera HP
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 py-2">

          {/* ── Creating ─────────────────────────────────────────────────── */}
          {step === "creating" && (
            <div className="flex flex-col items-center gap-3 py-6">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Membuat sesi scan…</p>
            </div>
          )}

          {/* ── Waiting (QR shown) ────────────────────────────────────────── */}
          {step === "waiting" && captureUrl && (
            <>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Smartphone className="w-4 h-4 text-primary" />
                <span>Scan QR ini dengan kamera HP Anda</span>
              </div>

              <div className="p-3 bg-white rounded-xl shadow-md border border-border">
                <QRCodeImage url={captureUrl} size={200} />
              </div>

              <div className="flex items-center gap-2 text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-400 rounded-lg px-3 py-2 w-full">
                <ScanLine className="w-3.5 h-3.5 flex-shrink-0" />
                <span>HP dan komputer harus terhubung ke jaringan yang sama</span>
              </div>

              <div className="flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Menunggu foto dari HP…</span>
              </div>

              {/* Fallback: copy URL manually */}
              <details className="w-full">
                <summary className="text-xs text-muted-foreground cursor-pointer hover:text-foreground transition-colors">
                  Tidak bisa scan QR? Buka tautan ini di HP
                </summary>
                <div className="mt-2 flex items-center gap-2">
                  <code className="text-[10px] break-all bg-muted rounded px-2 py-1 flex-1 select-all">
                    {captureUrl}
                  </code>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs rounded-lg flex-shrink-0"
                    onClick={() => navigator.clipboard.writeText(captureUrl)}
                  >
                    Salin
                  </Button>
                </div>
              </details>
            </>
          )}

          {/* ── Processing ───────────────────────────────────────────────── */}
          {step === "processing" && (
            <div className="flex flex-col items-center gap-3 py-6">
              <div className="relative">
                <Loader2 className="w-10 h-10 animate-spin text-primary" />
                <Zap className="w-4 h-4 text-yellow-500 absolute bottom-0 right-0" />
              </div>
              <p className="text-sm font-medium">Memproses dokumen…</p>
              <p className="text-xs text-muted-foreground text-center max-w-xs">
                Mendeteksi tepi, memotong, meluruskan perspektif, dan menjalankan OCR
              </p>
            </div>
          )}

          {/* ── Done ─────────────────────────────────────────────────────── */}
          {step === "done" && (
            <div className="flex flex-col items-center gap-3 py-4">
              <CheckCircle2 className="w-10 h-10 text-green-500" />
              <p className="text-sm font-medium text-green-600 dark:text-green-400">
                Dokumen berhasil di-scan!
              </p>
              {processedImageB64 && (
                <img
                  src={`data:image/png;base64,${processedImageB64}`}
                  alt="Hasil scan"
                  className="max-h-40 rounded-lg border border-border object-contain shadow-sm"
                />
              )}
              <Badge variant="secondary" className="text-xs">
                Melanjutkan ke OCR &amp; AI…
              </Badge>
            </div>
          )}

          {/* ── Error ────────────────────────────────────────────────────── */}
          {step === "error" && (
            <div className="flex flex-col items-center gap-4 py-4 w-full">
              <AlertCircle className="w-10 h-10 text-destructive" />
              <p className="text-sm font-medium text-destructive">Scan Gagal</p>
              {errorMsg && (
                <p className="text-xs text-muted-foreground text-center max-w-xs bg-muted rounded-lg px-3 py-2">
                  {errorMsg}
                </p>
              )}
              <div className="flex gap-2 w-full">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1 rounded-xl text-xs"
                  onClick={() => onOpenChange(false)}
                >
                  <X className="w-3.5 h-3.5 mr-1" />
                  Tutup
                </Button>
                <Button
                  size="sm"
                  className="flex-1 rounded-xl text-xs"
                  onClick={startSession}
                >
                  <RefreshCw className="w-3.5 h-3.5 mr-1" />
                  Coba Lagi
                </Button>
              </div>
            </div>
          )}

          {/* Cancel button (shown while waiting) */}
          {(step === "waiting") && (
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-muted-foreground rounded-xl"
              onClick={() => onOpenChange(false)}
            >
              <X className="w-3.5 h-3.5 mr-1" />
              Batal
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

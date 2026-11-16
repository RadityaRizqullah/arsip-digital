"use client"

/**
 * ScanDialog — QR-code camera scan modal with corner detection review
 *
 * Flow:
 *   1. User clicks "Scan Kamera" → dialog opens → POST /api/scan/session
 *   2. Dialog renders a QR code pointing to the phone capture URL (served by
 *      the Python OCR microservice).
 *   3. User scans QR with phone → phone opens the web page → takes photo →
 *      POSTs image to the OCR service directly.
 *   4. Backend normalizes EXIF orientation and detects document corners.
 *   5. This dialog polls GET /api/scan/session?id=<id> until status="captured".
 *   6. Step "review": desktop shows photo with draggable 4-point corner polygon.
 *   7. User clicks "Luruskan & Simpan":
 *      POST /api/scan/save → crops full-res color image → saves to storage/temp
 *      → creates DocumentUploadJob → calls onComplete({ jobId })
 *   8. Parent workflow handles decoupled OCR via /api/upload-jobs/<id>/process.
 */

import { useState, useEffect, useRef, useCallback } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Camera,
  Loader2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  X,
  ScanLine,
  Smartphone,
  Crop,
  RotateCcw,
  Check,
} from "lucide-react"

// ---------------------------------------------------------------------------
// QR-code renderer
// ---------------------------------------------------------------------------

interface QRCodeProps {
  url: string
  size?: number
}

function QRCodeImage({ url, size = 220 }: QRCodeProps) {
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
// Convex Quadrilateral Geometry Check
// ---------------------------------------------------------------------------

function isConvexQuad(pts: [number, number][]): boolean {
  if (pts.length !== 4) return false
  let prevSign = 0
  for (let i = 0; i < 4; i++) {
    const p1 = pts[i]
    const p2 = pts[(i + 1) % 4]
    const p3 = pts[(i + 2) % 4]
    const cross = (p2[0] - p1[0]) * (p3[1] - p2[1]) - (p2[1] - p1[1]) * (p3[0] - p2[0])
    if (Math.abs(cross) < 1e-4) return false
    const sign = cross > 0 ? 1 : -1
    if (prevSign === 0) prevSign = sign
    else if (sign !== prevSign) return false
  }
  return true
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ScanResult {
  jobId: string
  extractedText?: string
  ocrEngine?: string
  avgConfidence?: number
  filePath?: string
}

interface ScanDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called when scan image is saved to storage. */
  onComplete: (result: ScanResult) => void
}

type ScanStep =
  | "idle"
  | "creating"        // POSTing to /api/scan/session
  | "waiting"         // Polling — phone hasn't taken a photo yet
  | "review"          // Image captured — review and adjust corners
  | "saving"          // Cropping full-res color image and creating job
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

  // Captured raw image and corners for review
  const [rawImageB64, setRawImageB64] = useState<string | null>(null)
  const [corners, setCorners] = useState<[number, number][]>([])
  const [initialCorners, setInitialCorners] = useState<[number, number][]>([])
  const [imgDims, setImgDims] = useState<{ width: number; height: number }>({ width: 0, height: 0 })
  const [isDetected, setIsDetected] = useState(false)
  const [activeHandle, setActiveHandle] = useState<number | null>(null)

  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const mountedRef = useRef(true)
  const svgRef = useRef<SVGSVGElement | null>(null)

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
      setRawImageB64(null)
      setCorners([])
      setInitialCorners([])
      setImgDims({ width: 0, height: 0 })
      setIsDetected(false)
      setActiveHandle(null)
    }
  }, [open, stopPolling])

  // ── Step 1: Create session ───────────────────────────────────────────────
  const startSession = useCallback(async () => {
    setStep("creating")
    setErrorMsg(null)
    setSessionId(null)
    setCaptureUrl(null)
    setRawImageB64(null)
    setCorners([])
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

          if (pollData.status === "captured" && pollData.imageB64) {
            stopPolling()

            const w = Number(pollData.width) || 0
            const h = Number(pollData.height) || 0
            const rawCorners: [number, number][] = (pollData.corners && pollData.corners.length === 4)
              ? pollData.corners.map((p: number[]) => [Number(p[0]), Number(p[1])] as [number, number])
              : [[0, 0], [w, 0], [w, h], [0, h]]

            setRawImageB64(pollData.imageB64)
            setImgDims({ width: w, height: h })
            setCorners(rawCorners)
            setInitialCorners(rawCorners)
            setIsDetected(Boolean(pollData.isDetected))
            setStep("review")
          }
        } catch {
          // Network blip — keep polling
        }
      }, 1500)
    } catch (err) {
      if (!mountedRef.current) return
      setStep("error")
      setErrorMsg(err instanceof Error ? err.message : String(err))
    }
  }, [stopPolling])

  // Auto-start when dialog opens
  useEffect(() => {
    if (open && step === "idle") {
      startSession()
    }
  }, [open, step, startSession])

  // ── Corner Drag Handling ──────────────────────────────────────────────────
  const handlePointerDown = (index: number, e: React.PointerEvent) => {
    e.preventDefault()
    e.stopPropagation()
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    setActiveHandle(index)
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    if (activeHandle === null || !svgRef.current || imgDims.width === 0) return

    const rect = svgRef.current.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return

    const x = Math.max(0, Math.min(imgDims.width, Math.round(((e.clientX - rect.left) / rect.width) * imgDims.width)))
    const y = Math.max(0, Math.min(imgDims.height, Math.round(((e.clientY - rect.top) / rect.height) * imgDims.height)))

    setCorners(prev => {
      const next = [...prev] as [number, number][]
      next[activeHandle] = [x, y]
      return next
    })
  }

  const handlePointerUp = (e: React.PointerEvent) => {
    if (activeHandle !== null) {
      try {
        ;(e.target as HTMLElement).releasePointerCapture(e.pointerId)
      } catch {}
      setActiveHandle(null)
    }
  }

  const resetCorners = () => {
    if (initialCorners.length === 4) {
      setCorners([...initialCorners])
    } else if (imgDims.width > 0 && imgDims.height > 0) {
      setCorners([
        [0, 0],
        [imgDims.width, 0],
        [imgDims.width, imgDims.height],
        [0, imgDims.height],
      ])
    }
  }

  // ── Step 3: Save Cropped Image & Trigger OCR Job ──────────────────────────
  const handleSaveAndProcess = async () => {
    if (!sessionId || corners.length !== 4) return
    setStep("saving")
    setErrorMsg(null)

    try {
      const res = await fetch("/api/scan/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, corners }),
      })
      const data = await res.json()

      if (!res.ok || !data.success) {
        throw new Error(data.error ?? "Gagal menyimpan hasil crop dokumen")
      }

      onComplete({
        jobId: data.jobId,
        filePath: data.filePath,
      })
    } catch (err) {
      if (!mountedRef.current) return
      setStep("review")
      setErrorMsg(err instanceof Error ? err.message : String(err))
    }
  }

  const validQuad = corners.length === 4 && isConvexQuad(corners)

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`${step === "review" ? "sm:max-w-2xl" : "sm:max-w-md"} rounded-2xl transition-all`}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Camera className="w-4 h-4 text-primary" />
            {step === "review" ? "Pratinjau & Penyesuaian Sudut Dokumen" : "Scan Dokumen via Kamera HP"}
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

          {/* ── Review & Adjust Corners ──────────────────────────────────── */}
          {step === "review" && rawImageB64 && (
            <div className="flex flex-col gap-3 w-full">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge variant={isDetected ? "default" : "secondary"} className="text-xs">
                    {isDetected ? "Tepi Terdeteksi Otomatis" : "Deteksi Tepi Manual"}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground">
                    Tarik 4 titik sudut untuk menyesuaikan bidang dokumen.
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs px-2 text-muted-foreground hover:text-foreground"
                  onClick={resetCorners}
                  title="Reset ke posisi awal"
                >
                  <RotateCcw className="w-3.5 h-3.5 mr-1" />
                  Reset
                </Button>
              </div>

              {/* Interactive Image & Polygon Canvas */}
              <div className="relative w-full overflow-hidden rounded-xl border border-border bg-black/5 select-none touch-none">
                <img
                  src={`data:image/jpeg;base64,${rawImageB64}`}
                  alt="Hasil Foto"
                  className="w-full h-auto max-h-[55vh] object-contain block mx-auto pointer-events-none"
                  onLoad={(e) => {
                    const nw = e.currentTarget.naturalWidth
                    const nh = e.currentTarget.naturalHeight
                    if (nw && nh && (imgDims.width !== nw || imgDims.height !== nh)) {
                      setImgDims({ width: nw, height: nh })
                      if (corners.length !== 4 || corners.every(([x, y]) => x === 0 && y === 0)) {
                        const fallbackCorners: [number, number][] = [[0, 0], [nw, 0], [nw, nh], [0, nh]]
                        setCorners(fallbackCorners)
                        setInitialCorners(fallbackCorners)
                      }
                    }
                  }}
                />

                {imgDims.width > 0 && imgDims.height > 0 && corners.length === 4 && (
                  <svg
                    ref={svgRef}
                    viewBox={`0 0 ${imgDims.width} ${imgDims.height}`}
                    className="absolute inset-0 w-full h-full cursor-crosshair"
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerLeave={handlePointerUp}
                  >
                    {/* Perspective quadrilateral */}
                    <polygon
                      points={corners.map(([x, y]) => `${x},${y}`).join(" ")}
                      fill={validQuad ? "rgba(14, 165, 233, 0.22)" : "rgba(239, 68, 68, 0.25)"}
                      stroke={validQuad ? "#0284c7" : "#ef4444"}
                      strokeWidth={Math.max(4, Math.round(imgDims.width / 250))}
                      strokeDasharray="6 4"
                    />

                    {/* Corner drag handles */}
                    {corners.map(([x, y], idx) => {
                      const radius = Math.max(16, Math.round(imgDims.width / 42))
                      const isHoveredOrActive = activeHandle === idx
                      return (
                        <g key={idx} className="cursor-grab active:cursor-grabbing">
                          <circle
                            cx={x}
                            cy={y}
                            r={radius}
                            fill={isHoveredOrActive ? "#0369a1" : "#0284c7"}
                            stroke="#ffffff"
                            strokeWidth={Math.max(3, Math.round(imgDims.width / 260))}
                            onPointerDown={(e) => handlePointerDown(idx, e)}
                          />
                          <text
                            x={x}
                            y={y + radius * 0.35}
                            fontSize={radius * 1.0}
                            fill="#ffffff"
                            fontWeight="bold"
                            textAnchor="middle"
                            className="pointer-events-none select-none"
                          >
                            {idx + 1}
                          </text>
                        </g>
                      )
                    })}
                  </svg>
                )}
              </div>

              {!validQuad && (
                <div className="flex items-center gap-1.5 text-xs text-destructive">
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>Bentuk sudut tidak valid (garis saling silang). Silakan sesuaikan posisi sudut.</span>
                </div>
              )}

              {errorMsg && (
                <div className="text-xs text-destructive bg-destructive/10 rounded-lg p-2 text-center">
                  {errorMsg}
                </div>
              )}

              {/* Action buttons */}
              <div className="flex justify-end gap-2 pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl text-xs"
                  onClick={() => onOpenChange(false)}
                >
                  Batal
                </Button>
                <Button
                  size="sm"
                  className="rounded-xl text-xs font-semibold"
                  disabled={!validQuad}
                  onClick={handleSaveAndProcess}
                >
                  <Crop className="w-3.5 h-3.5 mr-1" />
                  Luruskan &amp; Simpan Dokumen
                </Button>
              </div>
            </div>
          )}

          {/* ── Saving & Cropping ────────────────────────────────────────── */}
          {step === "saving" && (
            <div className="flex flex-col items-center gap-3 py-6">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
              <p className="text-sm font-medium">Memotong dan meluruskan dokumen…</p>
              <p className="text-xs text-muted-foreground text-center">
                Menyimpan gambar hasil crop beresolusi penuh sebagai dokumen asli.
              </p>
            </div>
          )}

          {/* ── Done ─────────────────────────────────────────────────────── */}
          {step === "done" && (
            <div className="flex flex-col items-center gap-3 py-4">
              <CheckCircle2 className="w-10 h-10 text-green-500" />
              <p className="text-sm font-medium text-green-600 dark:text-green-400">
                Dokumen berhasil disimpan!
              </p>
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
          {step === "waiting" && (
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-muted-foreground rounded-xl"
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
          )}

        </div>
      </DialogContent>
    </Dialog>
  )
}

/**
 * POST /api/scan/session
 *
 * Creates a new camera-scan session in the Python OCR microservice and
 * returns the session ID together with the URLs the desktop (QR) and phone
 * need.
 *
 * Response:
 *   {
 *     success: true,
 *     sessionId: string,       // e.g. "abc123…"
 *     captureUrl: string,      // opened by the phone (served by ocr_service.py)
 *     pollUrl: string,         // Next.js polling endpoint
 *   }
 *
 * GET /api/scan/session?id=<sessionId>
 *
 * Polls the OCR microservice for the current status of a scan session.
 *
 * Response:
 *   { success: true, status: "waiting" | "captured" }
 */

import { NextRequest, NextResponse } from "next/server"
import { requireUser, apiError } from "@/lib/auth"

const OCR_SERVICE_URL = process.env.OCR_SERVICE_URL ?? "http://127.0.0.1:8765"

export const dynamic = "force-dynamic"

// ---------------------------------------------------------------------------
// POST — create scan session
// ---------------------------------------------------------------------------
export async function POST(_req: NextRequest) {
  try {
    await requireUser()
  } catch (err) {
    return apiError(err)
  }

  let serviceRes: Response
  try {
    serviceRes = await fetch(`${OCR_SERVICE_URL}/scan/session`, { method: "POST" })
  } catch {
    return NextResponse.json(
      { success: false, error: "OCR service unreachable. Make sure python/ocr_service.py is running." },
      { status: 502 }
    )
  }

  if (!serviceRes.ok) {
    const text = await serviceRes.text()
    return NextResponse.json(
      { success: false, error: `OCR service error: ${text}` },
      { status: 502 }
    )
  }

  const data = await serviceRes.json()
  const sessionId: string = data.session_id

  // The phone needs to reach the OCR service directly so it can POST the image
  // without going through Next.js (avoids double-proxying large files).
  // We expose the OCR service host via NEXT_PUBLIC_OCR_CAPTURE_HOST; fall back
  // to the server-side URL for development scenarios where phone + desktop share
  // the same LAN.
  const captureHost =
    process.env.NEXT_PUBLIC_OCR_CAPTURE_HOST ??
    OCR_SERVICE_URL.replace("127.0.0.1", "localhost")

  const captureUrl = `${captureHost}/scan/capture/${sessionId}`
  // Polling goes through Next.js (same-origin, authenticated)
  const pollUrl = `/api/scan/session?id=${sessionId}`

  return NextResponse.json({ success: true, sessionId, captureUrl, pollUrl })
}

// ---------------------------------------------------------------------------
// GET — poll session status
// ---------------------------------------------------------------------------
export async function GET(req: NextRequest) {
  try {
    await requireUser()
  } catch (err) {
    return apiError(err)
  }

  const { searchParams } = new URL(req.url)
  const sessionId = searchParams.get("id")
  if (!sessionId) {
    return NextResponse.json({ success: false, error: "Missing session id" }, { status: 400 })
  }

  let serviceRes: Response
  try {
    serviceRes = await fetch(`${OCR_SERVICE_URL}/scan/session/${sessionId}`)
  } catch {
    return NextResponse.json(
      { success: false, error: "OCR service unreachable" },
      { status: 502 }
    )
  }

  if (serviceRes.status === 404) {
    return NextResponse.json({ success: false, error: "Session not found or expired" }, { status: 404 })
  }
  if (!serviceRes.ok) {
    return NextResponse.json({ success: false, error: "OCR service error" }, { status: 502 })
  }

  const data = await serviceRes.json()
  return NextResponse.json({
    success: true,
    status: data.status,
    imageB64: data.image_b64,
    corners: data.corners,
    isDetected: data.is_detected,
    width: data.width,
    height: data.height,
  })
}

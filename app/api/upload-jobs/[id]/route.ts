import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { currentUser } from "@/lib/auth"

export const dynamic = "force-dynamic"

// GET /api/upload-jobs/[id] — fetch current job state
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const job = await prisma.documentUploadJob.findUnique({
      where: { id },
    })

    if (!job) {
      return NextResponse.json({ success: false, error: "Job not found" }, { status: 404 })
    }

    return NextResponse.json({ success: true, job })
  } catch (err) {
    console.error("[upload-jobs/[id] GET]", err)
    return NextResponse.json({ success: false, error: "Failed to fetch job." }, { status: 500 })
  }
}

// PATCH /api/upload-jobs/[id] — update wizard step / final metadata from frontend
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await req.json()

    const allowedFields: Record<string, boolean> = {
      currentStep: true,
      finalMetadata: true,
      status: true,
    }

    // Only pick allowed fields to prevent arbitrary overwrites
    const data: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(body)) {
      if (allowedFields[k]) data[k] = v
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ success: false, error: "No valid fields to update." }, { status: 400 })
    }

    const job = await prisma.documentUploadJob.update({
      where: { id },
      data,
    })

    return NextResponse.json({ success: true, job })
  } catch (err) {
    console.error("[upload-jobs/[id] PATCH]", err)
    return NextResponse.json({ success: false, error: "Failed to update job." }, { status: 500 })
  }
}

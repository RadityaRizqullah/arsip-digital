import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { apiError, audit, requireUser } from "@/lib/auth"
import fs from "fs"
import path from "path"
import { DOCS_ROOT, TRASH_ROOT } from "@/lib/storage"

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["admin"])
    const { id } = await params

    const body = await req.json().catch(() => ({}))
    const rejectReason = typeof body.reason === "string" ? body.reason.trim() : ""

    let request = await prisma.documentDeletionRequest.findUnique({
      where: { id },
      include: {
        document: true,
        requester: { select: { id: true, name: true } },
      },
    })

    if (!request) {
      request = await prisma.documentDeletionRequest.findFirst({
        where: { documentId: id, status: "pending" },
        include: {
          document: true,
          requester: { select: { id: true, name: true } },
        },
      })
    }

    if (!request) {
      return NextResponse.json(
        { success: false, error: "Permintaan penghapusan tidak ditemukan." },
        { status: 404 }
      )
    }

    if (request.status !== "pending") {
      return NextResponse.json(
        {
          success: false,
          error: `Permintaan penghapusan tidak dapat ditolak karena berstatus "${request.status}".`,
        },
        { status: 400 }
      )
    }

    const docId = request.documentId
    const docTitle = request.document.title
    const now = new Date()

    // Move files back from trash to documents folder
    const trashDir = path.join(TRASH_ROOT, docId)
    const docDir = path.join(DOCS_ROOT, docId)
    
    let filesRestored = false
    if (fs.existsSync(trashDir)) {
      try {
        // Ensure documents directory parent exists
        fs.mkdirSync(path.dirname(docDir), { recursive: true })
        // Move the entire directory back from trash to documents
        fs.renameSync(trashDir, docDir)
        filesRestored = true
      } catch (moveErr) {
        console.warn(`[reject-deletion] Could not restore files from trash for ${docId}:`, moveErr)
        // Continue with DB update even if file move fails
      }
    }

    // Transaction: Reject request and restore document to active
    await prisma.$transaction([
      prisma.documentDeletionRequest.update({
        where: { id: request.id },
        data: {
          status: "rejected",
          approvedBy: user.id,
          reviewedAt: now,
        },
      }),
      prisma.document.update({
        where: { id: docId },
        data: {
          deletionStatus: "active",
          deletedAt: null,
          deleted_at: null,
          deletedBy: null,
          deleteReason: "",
        },
      }),
    ])

    await audit(
      user,
      "reject_deletion",
      "Menolak Penghapusan Dokumen",
      docTitle,
      `Permintaan penghapusan ditolak oleh ${user.name}. Diajukan oleh: ${request.requester.name} pada ${request.requestedAt.toISOString()}. Alasan awal: "${request.reason}". Catatan penolakan: "${rejectReason || "-"}". Dokumen dipulihkan ke status aktif. ${filesRestored ? "File dipulihkan dari trash." : ""}`,
      req,
      "SUCCESS"
    )

    return NextResponse.json({
      success: true,
      message: "Permintaan penghapusan ditolak. Dokumen telah dipulihkan ke status aktif.",
    })
  } catch (err) {
    return apiError(err)
  }
}

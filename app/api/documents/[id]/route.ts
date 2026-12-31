import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { editDocument } from "@/lib/archival"
import { apiError, requireUser } from "@/lib/auth"
import { canViewDocument } from "@/lib/document-access"

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser()
    const { id } = await params
    const document = await prisma.document.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        documentNumber: true,
        category: true,
        classificationCode: true,
        year: true,
        date: true,
        fileType: true,
        fileSize: true,
        fileUrl: true,
        storagePath: true,
        uploadedBy: true,
        uploadedById: true,
        status: true,
        deletionStatus: true,
        deletedAt: true,
        applicantName: true,
        applicantNik: true,
        rtRw: true,
        verifiedBy: true,
        version: true,
        description: true,
        ocrConfidence: true,
        tags: true,
        ocrSnippet: true,
        ocrFullText: true,
        storageLocation: true,
        thumbnailUrl: true,
        embeddingSkipped: true,
        embeddingModel: true,
        embeddingDim: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    if (!document || !canViewDocument(user, document)) {
      return NextResponse.json({ success: false, error: "Dokumen tidak ditemukan." }, { status: 404 })
    }

    return NextResponse.json({ success: true, document })
  } catch (err) {
    return apiError(err)
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(["admin"])
    const document = await editDocument(user, (await params).id, await req.json(), req)
    return NextResponse.json({ success: true, document })
  } catch (err) {
    return apiError(err)
  }
}

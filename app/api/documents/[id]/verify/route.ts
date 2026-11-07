import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { apiError, audit, requireUser } from "@/lib/auth"

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser()
    const { id } = await params

    const doc = await prisma.document.findUnique({ where: { id } })
    if (!doc) return NextResponse.json({ success: false, error: "Dokumen tidak ditemukan." }, { status: 404 })

    // Verify the document
    const verified = await prisma.document.update({
      where: { id },
      data: {
        status: "archived",
        verifiedBy: user.name,
      },
    })

    await audit(user, "verify", "Memverifikasi Dokumen", doc.title, `Dokumen diverifikasi oleh ${user.name}`, req)

    return NextResponse.json({ success: true, document: verified })
  } catch (err) {
    return apiError(err)
  }
}

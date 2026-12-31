import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { apiError, audit, requireUser } from "@/lib/auth"
import { ACTIVE_DOCUMENT } from "@/lib/document-access"

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(["admin"])
    const { id } = await params

    const doc = await prisma.document.findFirst({ where: { id, ...ACTIVE_DOCUMENT }, select: { title: true } })
    if (!doc) return NextResponse.json({ success: false, error: "Dokumen tidak ditemukan." }, { status: 404 })

    const verified = await prisma.document.update({ where: { id }, data: { status: "archived", verifiedBy: user.name } })
    await audit(user, "verify", "Memverifikasi Dokumen", doc.title, `Dokumen diverifikasi oleh ${user.name}`, req)
    return NextResponse.json({ success: true, document: verified })
  } catch (err) {
    return apiError(err)
  }
}

import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { apiError, requireUser } from "@/lib/auth"

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireUser(["admin"])
    const { id: categoryId } = await params
    const { code } = await req.json()
    if (!code?.trim()) return NextResponse.json({ success: false, error: "Kode klasifikasi wajib diisi." }, { status: 400 })
    const classificationCode = await prisma.categoryClassificationCode.create({ data: { categoryId, code: code.trim() } })
    return NextResponse.json({ success: true, classificationCode }, { status: 201 })
  } catch (error) {
    return apiError(error)
  }
}

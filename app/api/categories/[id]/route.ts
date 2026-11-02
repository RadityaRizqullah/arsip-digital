import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { apiError, audit, requireUser } from "@/lib/auth"

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(["admin"])
    const { id } = await params
    const body = await req.json()
    const category = await prisma.category.update({
      where: { id },
      data: { code: body.code?.trim(), name: body.name?.trim(), description: body.description, active: body.active, updatedAt: new Date() },
    })
    await audit(user, "edit", "Memperbarui Kategori", category.name, "Data kategori diperbarui", req)
    return NextResponse.json({ success: true, category })
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return NextResponse.json({ success: false, error: "Kategori tidak ditemukan." }, { status: 404 })
    return apiError(error)
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(["admin"])
    const { id } = await params
    const category = await prisma.category.delete({ where: { id } })
    await audit(user, "delete", "Menghapus Kategori", category.name, "Kategori dihapus", req)
    return NextResponse.json({ success: true })
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return NextResponse.json({ success: false, error: "Kategori tidak ditemukan." }, { status: 404 })
    return apiError(error)
  }
}

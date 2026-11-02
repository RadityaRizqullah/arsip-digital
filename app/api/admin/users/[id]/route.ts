import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { apiError, requireUser } from "@/lib/auth"

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireUser(["admin"])
    const { name, identifier, nip, email, phone, role, department } = await req.json()
    if (!name?.trim()) return NextResponse.json({ success: false, error: "Nama wajib diisi." }, { status: 400 })
    if (role && !["admin", "asn"].includes(role)) return NextResponse.json({ success: false, error: "Role tidak valid." }, { status: 400 })
    const { id } = await params
    const user = await prisma.user.update({
      where: { id },
      data: { name: name.trim(), identifier: identifier?.trim() ?? "", nip: nip ?? "", email: email ?? "", phone: phone ?? "", role: role ?? undefined, department: department ?? "" },
      select: { id: true, name: true, identifier: true, role: true, nip: true, email: true, phone: true, department: true, active: true, lastLogin: true, createdAt: true },
    })
    return NextResponse.json({ success: true, user })
  } catch (error: unknown) {
    if ((error as { code?: string }).code === "P2002") {
      return NextResponse.json({ success: false, error: "Username login sudah digunakan." }, { status: 409 })
    }
    if ((error as { code?: string }).code === "P2025") return NextResponse.json({ success: false, error: "User tidak ditemukan." }, { status: 404 })
    return apiError(error)
  }
}

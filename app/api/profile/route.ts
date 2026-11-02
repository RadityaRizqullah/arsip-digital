import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { requireUser, apiError } from "@/lib/auth"

export async function GET() {
  try {
    const user = await requireUser()
    const profile = await prisma.user.findUnique({ where: { id: user.id }, select: { id: true, name: true, identifier: true, role: true, nip: true, email: true, phone: true, department: true, lastLogin: true, createdAt: true } })
    return NextResponse.json({ success: true, user: profile })
  } catch (err) {
    return apiError(err)
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireUser()
    const { name, nip, email, phone, department } = await req.json()
    if (!name?.trim()) return NextResponse.json({ success: false, error: "Nama wajib diisi." }, { status: 400 })
    const updated = await prisma.user.update({ where: { id: user.id }, data: { name: name.trim(), nip, email, phone, department }, select: { id: true, name: true, identifier: true, role: true, nip: true, email: true, phone: true, department: true, lastLogin: true, createdAt: true } })
    return NextResponse.json({ success: true, user: updated })
  } catch (err) {
    return apiError(err)
  }
}

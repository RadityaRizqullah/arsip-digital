import { NextResponse } from "next/server"
import { currentUser, apiError } from "@/lib/auth"
import prisma from "@/lib/db"

export async function GET() {
  try {
    const me = await currentUser()
    if (!me) return NextResponse.json({ success: false, error: "Unauthenticated" }, { status: 401 })
    const user = await prisma.user.findUnique({ where: { id: me.id }, select: { id: true, name: true, identifier: true, role: true, nip: true, email: true, phone: true, department: true, lastLogin: true, createdAt: true } })
    if (!user) return NextResponse.json({ success: false, error: "User not found" }, { status: 404 })
    return NextResponse.json({ success: true, user })
  } catch (err) {
    return apiError(err)
  }
}

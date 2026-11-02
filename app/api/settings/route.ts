import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { apiError, requireUser } from "@/lib/auth"

const asRecord = (rows: { key: string; value: string }[]) => Object.fromEntries(rows.map(({ key, value }) => [key, value]))

export async function GET() {
  try {
    await requireUser()
    return NextResponse.json({ success: true, settings: asRecord(await prisma.setting.findMany({ orderBy: { key: "asc" } })) })
  } catch (error) {
    return apiError(error)
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireUser(["admin"])
    const updates: Record<string, string> = await req.json()
    await prisma.$transaction(Object.entries(updates).map(([key, value]) => prisma.setting.upsert({
      where: { key },
      create: { key, value: String(value) },
      update: { value: String(value), updatedAt: new Date() },
    })))
    return NextResponse.json({ success: true, settings: asRecord(await prisma.setting.findMany({ orderBy: { key: "asc" } })) })
  } catch (error) {
    return apiError(error)
  }
}

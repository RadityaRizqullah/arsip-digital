import { NextRequest, NextResponse } from "next/server"
import prisma, { Prisma } from "@/lib/db"
import { apiError, passwordHash, requireUser } from "@/lib/auth"

export async function GET(req: NextRequest) {
  try {
    await requireUser(["admin"])
    const { searchParams } = new URL(req.url)
    const search = searchParams.get("search") ?? ""
    const limit = Math.min(Math.max(parseInt(searchParams.get("limit") ?? "10", 10), 1), 50)
    const offset = parseInt(searchParams.get("offset") ?? "0", 10)

    const where: Prisma.UserWhereInput = {}
    if (search.trim()) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { identifier: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { nip: { contains: search, mode: "insensitive" } },
      ]
    }

    const [users, total] = await prisma.$transaction([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
        select: { id: true, name: true, identifier: true, role: true, nip: true, email: true, phone: true, department: true, active: true, lastLogin: true, createdAt: true },
      }),
      prisma.user.count({ where }),
    ])

    return NextResponse.json({ success: true, users, total })
  } catch (error) {
    return apiError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireUser(["admin"])
    const body = await req.json()
    if (!body.identifier?.trim() || !body.name?.trim() || !body.password) {
      return NextResponse.json({ success: false, error: "Identitas, nama dan kata sandi wajib diisi." }, { status: 400 })
    }

    const user = await prisma.user.create({
      data: {
        name: body.name.trim(),
        identifier: body.identifier.trim(),
        passwordHash: await passwordHash(body.password),
        nip: body.nip ?? "",
        email: body.email ?? "",
        phone: body.phone ?? "",
        department: body.department ?? "",
        role: body.role ?? "asn",
        active: body.active ?? true,
      },
      select: { id: true, name: true, identifier: true, role: true, nip: true, email: true, phone: true, department: true, active: true, lastLogin: true, createdAt: true },
    })

    return NextResponse.json({ success: true, user }, { status: 201 })
  } catch (error: unknown) {
    if ((error as { code?: string }).code === "P2002") {
      return NextResponse.json({ success: false, error: "Username login sudah digunakan." }, { status: 409 })
    }
    return apiError(error)
  }
}

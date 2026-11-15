import { NextRequest, NextResponse } from "next/server"
import prisma, { Prisma } from "@/lib/db"
import { apiError, requireUser } from "@/lib/auth"

export async function GET(req: NextRequest) {
  try {
    await requireUser(["admin"])
    const { searchParams } = new URL(req.url)
    const search = searchParams.get("search") ?? ""
    const actionType = searchParams.get("actionType") ?? ""
    const userFilter = searchParams.get("user") ?? ""
    const limit = Math.min(parseInt(searchParams.get("limit") ?? "100", 10), 500)
    const offset = parseInt(searchParams.get("offset") ?? "0", 10)

    const where: Prisma.AuditLogWhereInput = {}
    if (search) {
      where.OR = [
        { userName: { contains: search, mode: "insensitive" } },
        { actionName: { contains: search, mode: "insensitive" } },
        { targetResource: { contains: search, mode: "insensitive" } },
        { details: { contains: search, mode: "insensitive" } },
      ]
    }
    if (actionType) where.actionType = actionType
    if (userFilter) where.userName = { contains: userFilter, mode: "insensitive" }

    const [logs, total] = await prisma.$transaction([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
        select: { id: true, createdAt: true, userName: true, role: true, ipAddress: true, actionType: true, actionName: true, targetResource: true, details: true, status: true },
      }),
      prisma.auditLog.count({ where }),
    ])
    // BigInt ids cannot be serialized by JSON.stringify — convert to string first.
    const serializable = logs.map((l) => ({ ...l, id: String(l.id) }))
    return NextResponse.json({ success: true, logs: serializable, total })
  } catch (err) {
    return apiError(err)
  }
}

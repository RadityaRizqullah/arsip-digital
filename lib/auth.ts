import crypto from "crypto"
import { cookies } from "next/headers"
import prisma from "@/lib/db"
import { ApiError } from "@/lib/api-error"

export type Role = "admin" | "asn"
export type CurrentUser = { id: string; name: string; identifier: string; role: Role }
export const COOKIE = "earsip_session"

export async function passwordHash(password: string) {
  return crypto.createHash("sha256").update(password).digest("hex")
}

export async function currentUser(): Promise<CurrentUser | null> {
  const token = (await cookies()).get(COOKIE)?.value
  if (!token) return null
  const session = await prisma.session.findFirst({
    where: { token, expiresAt: { gt: new Date() }, user: { active: true } },
    select: { user: { select: { id: true, name: true, identifier: true, role: true } } },
  })
  return session?.user as CurrentUser | undefined ?? null
}

export async function requireUser(roles?: Role[]) {
  const user = await currentUser()
  if (!user) throw new Error("UNAUTHENTICATED")
  if (roles && !roles.includes(user.role)) throw new Error("FORBIDDEN")
  return user
}

export async function audit(user: CurrentUser, actionType: string, actionName: string, targetResource: string, details: string, req?: Request, status: string = "SUCCESS") {
  try {
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        userName: user.name,
        role: user.role,
        ipAddress: req?.headers.get("x-forwarded-for")?.split(",")[0] ?? "-",
        actionType,
        actionName,
        targetResource,
        details,
        status,
      },
    })
  } catch (e) {
    // Audit logging must never crash the main operation.
    // Log to stderr so the issue is visible in server logs without surfacing to the user.
    console.error("[audit] Failed to write audit log:", e)
  }
}

export function apiError(error: unknown) {
  if (error instanceof ApiError) return Response.json({ success: false, error: error.message, ...error.extra }, { status: error.status })
  const message = error instanceof Error ? error.message : "Terjadi kesalahan pada server."
  if (message === "UNAUTHENTICATED") return Response.json({ success: false, error: "Silakan masuk terlebih dahulu." }, { status: 401 })
  if (message === "FORBIDDEN") return Response.json({ success: false, error: "Anda tidak memiliki akses untuk tindakan ini." }, { status: 403 })
  console.error("[api]", error)
  return Response.json({ success: false, error: "Terjadi kesalahan pada server." }, { status: 500 })
}

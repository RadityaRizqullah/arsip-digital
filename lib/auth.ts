import crypto from "crypto"
import { cookies } from "next/headers"
import pool, { ensureSchema } from "@/lib/db"

export type Role = "admin" | "asn"
export type CurrentUser = { id: string; name: string; identifier: string; role: Role }
const COOKIE = "earsip_session"

export async function passwordHash(password: string) {
  return crypto.createHash("sha256").update(password).digest("hex")
}
export async function currentUser(): Promise<CurrentUser | null> {
  const token = (await cookies()).get(COOKIE)?.value
  if (!token) return null
  await ensureSchema()
  const { rows } = await pool.query(`SELECT u.id,u.name,u.identifier,u.role FROM sessions s JOIN users u ON u.id=s."userId" WHERE s.token=$1 AND s."expiresAt">NOW() AND u.active=true`, [token])
  return rows[0] ?? null
}
export async function requireUser(roles?: Role[]) {
  const user = await currentUser()
  if (!user) throw new Error("UNAUTHENTICATED")
  if (roles && !roles.includes(user.role)) throw new Error("FORBIDDEN")
  return user
}
export async function audit(user: CurrentUser, actionType: string, actionName: string, targetResource: string, details: string, req?: Request) {
  await pool.query(`INSERT INTO audit_logs ("userId","userName",role,"ipAddress","actionType","actionName","targetResource",details,status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'SUCCESS')`, [user.id,user.name,user.role,req?.headers.get("x-forwarded-for")?.split(",")[0] ?? "-",actionType,actionName,targetResource,details])
}
export function apiError(error: unknown) {
  const message = error instanceof Error ? error.message : "Terjadi kesalahan pada server."
  if (message === "UNAUTHENTICATED") return Response.json({ success:false,error:"Silakan masuk terlebih dahulu." },{status:401})
  if (message === "FORBIDDEN") return Response.json({ success:false,error:"Anda tidak memiliki akses untuk tindakan ini." },{status:403})
  return Response.json({ success:false,error:"Terjadi kesalahan pada server." },{status:500})
}
export { COOKIE }

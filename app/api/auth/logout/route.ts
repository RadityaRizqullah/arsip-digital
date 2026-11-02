import { NextResponse } from "next/server"
import prisma from "@/lib/db"
import { COOKIE } from "@/lib/auth"

export async function POST(req: Request) {
  const token = req.headers.get("cookie")?.match(/earsip_session=([^;]+)/)?.[1]
  if (token) await prisma.session.deleteMany({ where: { token } })
  const response = NextResponse.json({ success: true })
  response.cookies.delete(COOKIE)
  return response
}

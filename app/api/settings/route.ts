import { NextRequest, NextResponse } from "next/server"
import pool, { ensureSchema } from "@/lib/db"
import { apiError, requireUser } from "@/lib/auth"

export async function GET() {
  try {
    await ensureSchema()
    await requireUser()
    const { rows } = await pool.query(`SELECT key, value FROM settings ORDER BY key`)
    const settings: Record<string, string> = {}
    for (const row of rows) {
      settings[row.key] = row.value
    }
    return NextResponse.json({ success: true, settings })
  } catch (e) {
    return apiError(e)
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await ensureSchema()
    await requireUser(["admin"])
    const updates: Record<string, string> = await req.json()
    for (const [key, value] of Object.entries(updates)) {
      await pool.query(
        `INSERT INTO settings (key, value, "updatedAt") VALUES ($1, $2, NOW())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, "updatedAt" = NOW()`,
        [key, String(value)]
      )
    }
    const { rows } = await pool.query(`SELECT key, value FROM settings ORDER BY key`)
    const settings: Record<string, string> = {}
    for (const row of rows) {
      settings[row.key] = row.value
    }
    return NextResponse.json({ success: true, settings })
  } catch (e) {
    return apiError(e)
  }
}

import { NextRequest, NextResponse } from "next/server"
import pool, { ensureSchema } from "@/lib/db"
import { apiError, requireUser } from "@/lib/auth"

export async function GET(req: NextRequest) {
  try {
    await ensureSchema()
    await requireUser()
    const { searchParams } = new URL(req.url)
    const search = searchParams.get("search") || ""
    const actionType = searchParams.get("actionType") || ""
    const userFilter = searchParams.get("user") || ""
    const limit = Math.min(parseInt(searchParams.get("limit") ?? "100", 10), 500)
    const offset = parseInt(searchParams.get("offset") ?? "0", 10)

    let query = `SELECT id,"createdAt","userName",role,"ipAddress","actionType","actionName","targetResource",details,status FROM audit_logs WHERE 1=1`
    const params: any[] = []
    let idx = 1

    if (search) {
      query += ` AND ("userName" ILIKE $${idx} OR "actionName" ILIKE $${idx} OR "targetResource" ILIKE $${idx} OR details ILIKE $${idx})`
      params.push(`%${search}%`)
      idx++
    }
    if (actionType) {
      query += ` AND "actionType"=$${idx}`
      params.push(actionType)
      idx++
    }
    if (userFilter) {
      query += ` AND "userName" ILIKE $${idx}`
      params.push(`%${userFilter}%`)
      idx++
    }

    query += ` ORDER BY "createdAt" DESC LIMIT $${idx} OFFSET $${idx + 1}`
    params.push(limit, offset)

    const { rows, rowCount } = await pool.query(query, params)
    const total = await pool.query(`SELECT COUNT(*)::int FROM audit_logs`)
    return NextResponse.json({ success: true, logs: rows, total: total.rows[0].count })
  } catch (err) {
    return apiError(err)
  }
}
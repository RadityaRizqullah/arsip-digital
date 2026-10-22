import { NextResponse } from "next/server"
import pool, { ensureSchema } from "@/lib/db"

export async function POST() {
  try {
    await ensureSchema()
    return NextResponse.json({
      success: true,
      message: "Database schema initialized successfully",
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    )
  }
}

export async function GET() {
  try {
    const client = await pool.connect()
    try {
      const result = await client.query(
        "SELECT COUNT(*) as count FROM documents"
      )
      return NextResponse.json({
        success: true,
        documentCount: parseInt(result.rows[0].count, 10),
      })
    } catch {
      return NextResponse.json(
        {
          success: false,
          error:
            "Table not found - please POST to /api/db-init to initialize schema",
        },
        { status: 503 }
      )
    } finally {
      client.release()
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    )
  }
}

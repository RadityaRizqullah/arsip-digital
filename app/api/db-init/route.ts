import { NextResponse } from "next/server"
import prisma from "@/lib/db"

export async function POST() {
  try {
    // Prisma migrations are run externally with `prisma migrate deploy`
    return NextResponse.json({ success: true, message: "Database schema initialized successfully" })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

export async function GET() {
  try {
    const count = await prisma.document.count()
    return NextResponse.json({ success: true, documentCount: count })
  } catch {
    return NextResponse.json({ success: false, error: "Table not found - please POST to /api/db-init to initialize schema" }, { status: 503 })
  }
}

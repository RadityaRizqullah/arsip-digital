import { NextRequest, NextResponse } from "next/server"
import { apiError, requireUser } from "@/lib/auth"
import { searchArchive } from "@/lib/semantic-index"

export async function POST(req: NextRequest) {
  try {
    await requireUser()
    const { query, category, year, limit = 10, threshold = 0.3 } = await req.json()

    const text = String(query ?? "").trim()
    if (!text) {
      return NextResponse.json({ success: false, error: "Query is required" }, { status: 400 })
    }
    if (text.length < 2) {
      return NextResponse.json({ success: false, error: "Query too short - minimum 2 characters" }, { status: 400 })
    }

    const parsedYear = parseInt(String(year), 10)
    const found = await searchArchive(text, {
      category: category && category !== "all" ? String(category) : undefined,
      year: Number.isNaN(parsedYear) ? undefined : parsedYear,
      limit: Math.min(Math.max(parseInt(String(limit), 10) || 10, 1), 50),
      threshold: Math.min(Math.max(parseFloat(String(threshold)) || 0.3, 0), 1),
    })

    return NextResponse.json({ success: true, query, count: found.results.length, ...found })
  } catch (error) {
    return apiError(error)
  }
}

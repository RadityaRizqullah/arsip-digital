import { NextRequest, NextResponse } from "next/server"
import { apiError, audit, requireUser } from "@/lib/auth"
import { getLocalModelSpec } from "@/lib/embedding-config"
import { startLocalModelInstall } from "@/lib/embedding"

export const dynamic = "force-dynamic"

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(["admin"])
    const body = (await req.json()) as { model?: string }
    const modelId = (body.model ?? "").trim()

    if (!getLocalModelSpec(modelId)) {
      return NextResponse.json(
        { success: false, error: `Model lokal '${modelId}' tidak tersedia dalam katalog.` },
        { status: 400 }
      )
    }

    try {
      const model = await startLocalModelInstall(modelId)
      await audit(
        user,
        "update",
        "Unduh Model Embedding Lokal",
        modelId,
        `Memulai pemasangan model lokal ${modelId}`,
        req
      )
      return NextResponse.json({ success: true, model })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return NextResponse.json(
        { success: false, error: msg },
        { status: 503 }
      )
    }
  } catch (error) {
    return apiError(error)
  }
}

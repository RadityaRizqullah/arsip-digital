import { NextResponse } from "next/server"
import { apiError, requireUser } from "@/lib/auth"
import { LOCAL_EMBEDDING_MODELS } from "@/lib/embedding-config"
import { fetchLocalModelsStatus } from "@/lib/embedding"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    await requireUser(["admin"])
    try {
      const models = await fetchLocalModelsStatus()
      return NextResponse.json({
        success: true,
        reachable: true,
        models,
        catalog: LOCAL_EMBEDDING_MODELS,
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return NextResponse.json({
        success: true,
        reachable: false,
        error: msg,
        models: [],
        catalog: LOCAL_EMBEDDING_MODELS,
      })
    }
  } catch (error) {
    return apiError(error)
  }
}

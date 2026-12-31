import { NextResponse } from "next/server"
import prisma from "@/lib/db"
import { apiError, requireUser } from "@/lib/auth"
import { ACTIVE_DOCUMENT } from "@/lib/document-access"
import { storageLimitBytes } from "@/lib/settings"
import { storageUsedBytes } from "@/lib/storage"

// GET /api/storage — how full the document storage is (all signed-in users)
export async function GET() {
  try {
    await requireUser()
    const [usedBytes, limitBytes, documentCount] = await Promise.all([
      storageUsedBytes(),
      storageLimitBytes(),
      prisma.document.count({ where: ACTIVE_DOCUMENT }),
    ])
    return NextResponse.json({ success: true, usedBytes, limitBytes, documentCount })
  } catch (err) {
    return apiError(err)
  }
}

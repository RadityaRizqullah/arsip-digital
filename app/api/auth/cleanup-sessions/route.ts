import { NextResponse } from "next/server"
import prisma from "@/lib/db"

/**
 * Session Cleanup Endpoint
 * 
 * Deletes all expired sessions from the database.
 * 
 * Usage:
 * - Call manually: POST /api/auth/cleanup-sessions
 * - Schedule via cron: curl -X POST https://yourapp.com/api/auth/cleanup-sessions
 * - Use GitHub Actions, Vercel Cron, or any task scheduler
 * 
 * Note: Login already cleans up expired sessions per-user, so this endpoint
 * is only needed if you want periodic cleanup of all users' expired sessions.
 * 
 * Security: Consider adding authentication if exposing this endpoint publicly,
 * or restrict access via IP allowlist in your reverse proxy.
 */
export async function POST() {
  try {
    const result = await prisma.session.deleteMany({
      where: { expiresAt: { lte: new Date() } }
    })
    
    return NextResponse.json({ 
      success: true, 
      message: `Cleaned up ${result.count} expired sessions.`,
      deletedCount: result.count 
    })
  } catch (error) {
    console.error("[cleanup-sessions] Failed to clean up sessions:", error)
    return NextResponse.json(
      { success: false, error: "Failed to clean up sessions." },
      { status: 500 }
    )
  }
}

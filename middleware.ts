import { NextRequest, NextResponse } from "next/server"

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl
  const hasSession = !!req.cookies.get("earsip_session")

  // All API routes: return 401 JSON when unauthenticated (never redirect to HTML)
  if (pathname.startsWith("/api") && !hasSession && !pathname.startsWith("/api/auth") && !pathname.startsWith("/api/db-init")) {
    return NextResponse.json({ success: false, error: "Silakan masuk terlebih dahulu." }, { status: 401 })
  }

  // Page routes: redirect to login when unauthenticated
  if (
    !hasSession &&
    !pathname.startsWith("/login") &&
    !pathname.startsWith("/api/auth") &&
    !pathname.startsWith("/api/db-init")
  ) {
    return NextResponse.redirect(new URL("/login", req.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/files).*)"],
}

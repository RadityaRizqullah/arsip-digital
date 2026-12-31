import { NextRequest, NextResponse } from "next/server"

// Only checks that a session cookie is present, so visitors get a quick redirect.
// It proves nothing: every route and page must check the session itself (requireUser / currentUser).
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl

  // HTTPS Enforcement (opt-in via ENFORCE_HTTPS_IN_APP environment variable)
  // Enable this when self-hosting without a reverse proxy that handles HTTPS termination.
  // Most production deployments (Vercel, AWS ALB, nginx) handle HTTPS upstream and don't need this.
  if (process.env.ENFORCE_HTTPS_IN_APP === "true") {
    const proto = req.headers.get("x-forwarded-proto")
    if (proto && proto !== "https") {
      return NextResponse.json(
        { success: false, error: "HTTPS required." },
        { status: 400 }
      )
    }
  }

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
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}

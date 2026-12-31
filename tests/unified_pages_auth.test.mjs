import "./register-ts-alias.mjs"
import { registerHooks } from "node:module"
import assert from "node:assert/strict"
import crypto from "node:crypto"
import { readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import test, { after, before } from "node:test"
import ts from "typescript"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const envPath = path.join(__dirname, "../.env")
const envLines = readFileSync(envPath, "utf8").split(/\r?\n/)
for (const line of envLines) {
  const m = line.match(/^([^#=]+)=["']?(.+?)["']?\s*$/)
  if (m) process.env[m[1].trim()] = m[2].trim()
}

const nextHeadersStub = `
export async function cookies() {
  return {
    get(name) {
      if (name === "earsip_session" && globalThis.__testSessionToken) {
        return { name, value: globalThis.__testSessionToken };
      }
      return undefined;
    }
  };
}
`

const nextNavigationStub = `
export class RedirectSignal extends Error {
  constructor(url) {
    super("NEXT_REDIRECT:" + url);
    this.url = url;
  }
}
export function redirect(url) {
  throw new RedirectSignal(url);
}
export function usePathname() {
  return "/";
}
export function useRouter() {
  return { push() {}, refresh() {}, replace() {} };
}
export function useSearchParams() {
  return new URLSearchParams();
}
`

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/headers") {
      return {
        url: `data:text/javascript;base64,${Buffer.from(nextHeadersStub).toString("base64")}`,
        shortCircuit: true,
      }
    }
    if (specifier === "next/navigation") {
      return {
        url: `data:text/javascript;base64,${Buffer.from(nextNavigationStub).toString("base64")}`,
        shortCircuit: true,
      }
    }
    if (specifier === "next/server") {
      return nextResolve("next/server.js", context)
    }
    if (specifier === "next/link") {
      return nextResolve("next/link.js", context)
    }
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (url.endsWith(".tsx") && !url.includes("/node_modules/")) {
      const source = readFileSync(fileURLToPath(url), "utf8")
      const { outputText } = ts.transpileModule(source, {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
        fileName: fileURLToPath(url),
      })
      return {
        format: "module",
        source: outputText,
        shortCircuit: true,
      }
    }
    return nextLoad(url, context)
  },
})

const { default: prisma } = await import("@/lib/db")
const { default: AdminLayout } = await import("@/app/admin/layout")
const { default: AdminDashboardPage } = await import("@/app/admin/page")
const { default: AdminDocumentsPage } = await import("@/app/admin/documents/page")
const { default: AdminUploadPage } = await import("@/app/admin/upload/page")
const { default: AdminSettingsPage } = await import("@/app/admin/settings/page")
const { default: DashboardPage } = await import("@/app/page")
const { default: DocumentsPage } = await import("@/app/documents/page")
const { default: SettingsPage } = await import("@/app/settings/page")
const dashboardStatsRoute = await import("@/app/api/dashboard/stats/route")
const adminStatsRoute = await import("@/app/api/admin/stats/route")
const settingsRoute = await import("@/app/api/settings/route")
const { NextRequest } = await import("next/server.js")

let adminToken = ""
let asnToken = ""
const createdUserIds = []

before(async () => {
  adminToken = `tok-unified-admin-${crypto.randomUUID()}`
  asnToken = `tok-unified-asn-${crypto.randomUUID()}`

  const adminUser = await prisma.user.create({
    data: {
      name: "Unified Test Admin",
      identifier: `unified-admin-${Date.now()}`,
      passwordHash: "hash",
      role: "admin",
      sessions: {
        create: { token: adminToken, expiresAt: new Date(Date.now() + 3600_000) },
      },
    },
  })
  const asnUser = await prisma.user.create({
    data: {
      name: "Unified Test ASN",
      identifier: `unified-asn-${Date.now()}`,
      passwordHash: "hash",
      role: "asn",
      sessions: {
        create: { token: asnToken, expiresAt: new Date(Date.now() + 3600_000) },
      },
    },
  })
  createdUserIds.push(adminUser.id, asnUser.id)
})

after(async () => {
  globalThis.__testSessionToken = undefined
  if (createdUserIds.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } })
  }
  await prisma.$disconnect()
})

async function captureRedirect(fn) {
  try {
    const result = await fn()
    return { redirectedTo: null, result }
  } catch (err) {
    if (err && typeof err === "object" && "url" in err) {
      return { redirectedTo: err.url, result: null }
    }
    throw err
  }
}

test("AdminLayout enforces role-based access: unauthenticated -> /login, asn -> /, admin -> children", async () => {
  globalThis.__testSessionToken = undefined
  const unauth = await captureRedirect(() => AdminLayout({ children: "secret-admin-ui" }))
  assert.equal(unauth.redirectedTo, "/login")

  globalThis.__testSessionToken = asnToken
  const asAsn = await captureRedirect(() => AdminLayout({ children: "secret-admin-ui" }))
  assert.equal(asAsn.redirectedTo, "/")

  globalThis.__testSessionToken = adminToken
  const asAdmin = await captureRedirect(() => AdminLayout({ children: "secret-admin-ui" }))
  assert.equal(asAdmin.redirectedTo, null)
  assert.equal(asAdmin.result, "secret-admin-ui")
})

test("Legacy /admin/* pages redirect to their merged unified routes", async () => {
  assert.equal((await captureRedirect(() => AdminDashboardPage())).redirectedTo, "/")
  assert.equal((await captureRedirect(() => AdminDocumentsPage())).redirectedTo, "/documents")
  assert.equal((await captureRedirect(() => AdminUploadPage())).redirectedTo, "/upload")
  assert.equal((await captureRedirect(() => AdminSettingsPage())).redirectedTo, "/settings")
})

function findElementProps(node, predicate) {
  if (!node || typeof node !== "object") return null
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findElementProps(item, predicate)
      if (found) return found
    }
    return null
  }
  if (predicate(node)) return node.props ?? null
  if (node.props?.children) {
    return findElementProps(node.props.children, predicate)
  }
  return null
}

test("Unified DashboardPage gates auth and passes role to DashboardContent", async () => {
  globalThis.__testSessionToken = undefined
  const unauth = await captureRedirect(() => DashboardPage())
  assert.equal(unauth.redirectedTo, "/login")

  globalThis.__testSessionToken = asnToken
  const asnResult = await captureRedirect(() => DashboardPage())
  assert.equal(asnResult.redirectedTo, null)
  const asnContentProps = findElementProps(
    asnResult.result,
    (el) => el.type?.name === "DashboardContent"
  )
  assert.equal(asnContentProps?.role, "asn")

  globalThis.__testSessionToken = adminToken
  const adminResult = await captureRedirect(() => DashboardPage())
  assert.equal(adminResult.redirectedTo, null)
  const adminContentProps = findElementProps(
    adminResult.result,
    (el) => el.type?.name === "DashboardContent"
  )
  assert.equal(adminContentProps?.role, "admin")
})

test("Dashboard stats APIs enforce role-based access for ASN vs Admin", async () => {
  globalThis.__testSessionToken = asnToken
  const asnAdminRes = await adminStatsRoute.GET(new NextRequest("http://localhost/api/admin/stats"))
  assert.equal(asnAdminRes.status, 403)

  const asnStaffRes = await dashboardStatsRoute.GET(new NextRequest("http://localhost/api/dashboard/stats"))
  assert.equal(asnStaffRes.status, 200)
  const asnData = await asnStaffRes.json()
  assert.equal(asnData.success, true)
  assert.equal(asnData.recentLogs, undefined)

  globalThis.__testSessionToken = adminToken
  const adminRes = await adminStatsRoute.GET(new NextRequest("http://localhost/api/admin/stats"))
  assert.equal(adminRes.status, 200)
  const adminData = await adminRes.json()
  assert.equal(adminData.success, true)
  assert.ok(Array.isArray(adminData.recentLogs))
  assert.ok(Array.isArray(adminData.categories))
})

test("Unified DocumentsPage gates auth and passes isAdmin by role", async () => {
  globalThis.__testSessionToken = undefined
  const unauth = await captureRedirect(() => DocumentsPage())
  assert.equal(unauth.redirectedTo, "/login")

  globalThis.__testSessionToken = asnToken
  const asnResult = await captureRedirect(() => DocumentsPage())
  assert.equal(asnResult.redirectedTo, null)
  const asnProps = findElementProps(
    asnResult.result,
    (el) => el.type?.name === "DocumentsContent"
  )
  assert.equal(asnProps?.isAdmin, false)

  globalThis.__testSessionToken = adminToken
  const adminResult = await captureRedirect(() => DocumentsPage())
  assert.equal(adminResult.redirectedTo, null)
  const adminProps = findElementProps(
    adminResult.result,
    (el) => el.type?.name === "DocumentsContent"
  )
  assert.equal(adminProps?.isAdmin, true)
})

test("Unified SettingsPage gates auth, passes role, and blocks ASN from admin-only system tab", async () => {
  globalThis.__testSessionToken = undefined
  const unauth = await captureRedirect(() => SettingsPage({ searchParams: Promise.resolve({ tab: "system" }) }))
  assert.equal(unauth.redirectedTo, "/login")

  globalThis.__testSessionToken = asnToken
  const asnResult = await captureRedirect(() => SettingsPage({ searchParams: Promise.resolve({ tab: "system" }) }))
  assert.equal(asnResult.redirectedTo, null)
  const asnProps = findElementProps(
    asnResult.result,
    (el) => el.type?.name === "UnifiedSettingsContent"
  )
  assert.equal(asnProps?.role, "asn")
  assert.equal(asnProps?.initialTab, "preferences")

  globalThis.__testSessionToken = adminToken
  const adminResult = await captureRedirect(() => SettingsPage({ searchParams: Promise.resolve({ tab: "system" }) }))
  assert.equal(adminResult.redirectedTo, null)
  const adminProps = findElementProps(
    adminResult.result,
    (el) => el.type?.name === "UnifiedSettingsContent"
  )
  assert.equal(adminProps?.role, "admin")
  assert.equal(adminProps?.initialTab, "system")
})

test("Settings PATCH API rejects ASN staff and allows Admin", async () => {
  const existing = await prisma.setting.findUnique({ where: { key: "ai_suggest_enabled" } })

  globalThis.__testSessionToken = asnToken
  const asnPatch = await settingsRoute.PATCH(
    new NextRequest("http://localhost/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ai_suggest_enabled: "true" }),
    })
  )
  assert.equal(asnPatch.status, 403)

  globalThis.__testSessionToken = adminToken
  const adminPatch = await settingsRoute.PATCH(
    new NextRequest("http://localhost/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ai_suggest_enabled: existing?.value ?? "true" }),
    })
  )
  assert.equal(adminPatch.status, 200)
  const adminJson = await adminPatch.json()
  assert.equal(adminJson.success, true)
})

import "./register-ts-alias.mjs"
import assert from "node:assert/strict"
import test from "node:test"

const {
  isAdminRole,
  getSidebarSections,
  getSettingsTabs,
  resolveSettingsTab,
  getDashboardFeatures,
  getPostLoginRedirect,
  LEGACY_ADMIN_REDIRECTS,
} = await import("@/lib/role-navigation")

test("isAdminRole only returns true for admin", () => {
  assert.equal(isAdminRole("admin"), true)
  assert.equal(isAdminRole("asn"), false)
  assert.equal(isAdminRole(null), false)
  assert.equal(isAdminRole(undefined), false)
})

test("getSidebarSections shows shared routes to ASN staff without admin section", () => {
  const sections = getSidebarSections("asn")
  const titles = sections.map((s) => s.title)
  const hrefs = sections.flatMap((s) => s.items.map((i) => i.href))

  assert.deepEqual(titles, ["Menu Utama", "Pengaturan"])
  assert.ok(hrefs.includes("/"))
  assert.ok(hrefs.includes("/documents"))
  assert.ok(hrefs.includes("/search"))
  assert.ok(hrefs.includes("/upload"))
  assert.ok(hrefs.includes("/my-documents"))
  assert.ok(hrefs.includes("/profile"))
  assert.ok(hrefs.includes("/settings"))
  assert.ok(hrefs.includes("/help"))

  assert.equal(hrefs.includes("/admin"), false)
  assert.equal(hrefs.includes("/admin/documents"), false)
  assert.equal(hrefs.includes("/admin/upload"), false)
  assert.equal(hrefs.includes("/admin/settings"), false)
  assert.equal(hrefs.includes("/admin/categories"), false)
  assert.equal(hrefs.includes("/admin/users"), false)
  assert.equal(hrefs.includes("/admin/audit-log"), false)
  assert.equal(hrefs.includes("/admin/trash"), false)
})

test("getSidebarSections includes Administrasi section for admin using unified shared routes", () => {
  const sections = getSidebarSections("admin")
  const titles = sections.map((s) => s.title)
  const hrefs = sections.flatMap((s) => s.items.map((i) => i.href))

  assert.deepEqual(titles, ["Menu Utama", "Administrasi", "Pengaturan"])
  // Shared routes (not duplicated under /admin/*)
  assert.ok(hrefs.includes("/"))
  assert.ok(hrefs.includes("/documents"))
  assert.ok(hrefs.includes("/upload"))
  assert.ok(hrefs.includes("/settings"))
  assert.equal(hrefs.includes("/admin"), false)
  assert.equal(hrefs.includes("/admin/documents"), false)
  assert.equal(hrefs.includes("/admin/upload"), false)
  assert.equal(hrefs.includes("/admin/settings"), false)

  // Admin-only routes
  assert.ok(hrefs.includes("/admin/categories"))
  assert.ok(hrefs.includes("/admin/users"))
  assert.ok(hrefs.includes("/admin/audit-log"))
  assert.ok(hrefs.includes("/admin/trash"))
})

test("getSettingsTabs hides admin-only system tab from ASN staff and exposes it to admin", () => {
  const asnTabs = getSettingsTabs("asn")
  assert.deepEqual(
    asnTabs.map((t) => t.id),
    ["preferences", "account"]
  )
  assert.equal(asnTabs.some((t) => t.adminOnly), false)

  const adminTabs = getSettingsTabs("admin")
  assert.deepEqual(
    adminTabs.map((t) => t.id),
    ["preferences", "account", "system"]
  )
  const systemTab = adminTabs.find((t) => t.id === "system")
  assert.equal(systemTab?.adminOnly, true)
})

test("resolveSettingsTab prevents ASN staff from selecting admin-only system tab", () => {
  assert.equal(resolveSettingsTab("system", "asn"), "preferences")
  assert.equal(resolveSettingsTab("account", "asn"), "account")
  assert.equal(resolveSettingsTab("unknown", "asn"), "preferences")
  assert.equal(resolveSettingsTab(null, "asn"), "preferences")

  assert.equal(resolveSettingsTab("system", "admin"), "system")
  assert.equal(resolveSettingsTab("account", "admin"), "account")
  assert.equal(resolveSettingsTab("unknown", "admin"), "preferences")
})

test("getDashboardFeatures gates admin stats, audit logs, and category quick view by role", () => {
  assert.deepEqual(getDashboardFeatures("asn"), {
    statsEndpoint: "/api/dashboard/stats",
    showAdminKpis: false,
    showAuditLogs: false,
    showCategoryQuickView: false,
  })

  assert.deepEqual(getDashboardFeatures("admin"), {
    statsEndpoint: "/api/admin/stats",
    showAdminKpis: true,
    showAuditLogs: true,
    showCategoryQuickView: true,
  })
})

test("getPostLoginRedirect sends both roles to unified root dashboard", () => {
  assert.equal(getPostLoginRedirect("admin"), "/")
  assert.equal(getPostLoginRedirect("asn"), "/")
  assert.equal(getPostLoginRedirect(null), "/")
})

test("LEGACY_ADMIN_REDIRECTS maps merged routes", () => {
  assert.deepEqual(LEGACY_ADMIN_REDIRECTS, {
    "/admin": "/",
    "/admin/documents": "/documents",
    "/admin/upload": "/upload",
    "/admin/settings": "/settings",
  })
})

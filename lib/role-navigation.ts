/**
 * What each role sees: menus, tabs and landing pages. This hides things, it
 * protects nothing; access is enforced by requireUser() and document-access.ts.
 */

export type SidebarIconKey =
  | "dashboard"
  | "documents"
  | "search"
  | "upload"
  | "my-documents"
  | "categories"
  | "users"
  | "audit-log"
  | "trash"
  | "profile"
  | "settings"
  | "help"

export interface SidebarItemPolicy {
  icon: SidebarIconKey
  label: string
  href: string
  badge?: string
  badgeVariant?: "default" | "destructive" | "accent"
}

export interface SidebarSectionPolicy {
  title: string
  items: SidebarItemPolicy[]
}

/**
 * Returns true only when the given role string represents an Admin.
 */
export function isAdminRole(role?: string | null): boolean {
  return role === "admin"
}

const SHARED_MAIN_SECTION: SidebarSectionPolicy = {
  title: "Menu Utama",
  items: [
    { icon: "dashboard", label: "Dashboard", href: "/" },
    { icon: "documents", label: "Dokumen Arsip", href: "/documents" },
    { icon: "search", label: "Pencarian AI", badge: "Smart", href: "/search" },
    { icon: "upload", label: "Unggah Dokumen", href: "/upload" },
    { icon: "my-documents", label: "Dokumen Saya", href: "/my-documents" },
  ],
}

const ADMIN_SECTION: SidebarSectionPolicy = {
  title: "Administrasi",
  items: [
    { icon: "categories", label: "Kategori & Jenis Arsip", href: "/admin/categories" },
    { icon: "users", label: "Manajemen Pegawai", href: "/admin/users" },
    { icon: "audit-log", label: "Audit Log Sistem", href: "/admin/audit-log" },
    { icon: "trash", label: "Tempat Sampah", href: "/admin/trash", badgeVariant: "destructive" },
  ],
}

const SHARED_SETTINGS_SECTION: SidebarSectionPolicy = {
  title: "Pengaturan",
  items: [
    { icon: "profile", label: "Profil & Akun", href: "/profile" },
    { icon: "settings", label: "Pengaturan", href: "/settings" },
    { icon: "help", label: "Pusat Bantuan", href: "/help" },
  ],
}

/**
 * Returns the unified sidebar sections visible to the given role.
 */
export function getSidebarSections(role?: string | null): SidebarSectionPolicy[] {
  if (isAdminRole(role)) {
    return [SHARED_MAIN_SECTION, ADMIN_SECTION, SHARED_SETTINGS_SECTION]
  }
  return [SHARED_MAIN_SECTION, SHARED_SETTINGS_SECTION]
}

export type SettingsTabId = "preferences" | "account" | "system"

export interface SettingsTabPolicy {
  id: SettingsTabId
  label: string
  adminOnly: boolean
}

const ALL_SETTINGS_TABS: SettingsTabPolicy[] = [
  { id: "preferences", label: "Tampilan & Notifikasi", adminOnly: false },
  { id: "account", label: "Profil & Keamanan", adminOnly: false },
  { id: "system", label: "Sistem & AI", adminOnly: true },
]

/**
 * Returns settings tabs accessible to the given role.
 */
export function getSettingsTabs(role?: string | null): SettingsTabPolicy[] {
  const admin = isAdminRole(role)
  return ALL_SETTINGS_TABS.filter((tab) => !tab.adminOnly || admin)
}

/**
 * Resolves a requested settings tab against the user's role, falling back to "preferences".
 */
export function resolveSettingsTab(
  requestedTab?: string | null,
  role?: string | null
): SettingsTabId {
  const allowed = getSettingsTabs(role)
  const matched = allowed.find((tab) => tab.id === requestedTab)
  return matched ? matched.id : "preferences"
}

export interface DashboardFeatures {
  statsEndpoint: "/api/admin/stats" | "/api/dashboard/stats"
  showAdminKpis: boolean
  showAuditLogs: boolean
  showCategoryQuickView: boolean
}

/**
 * Returns the dashboard feature set and stats endpoint for the given role.
 */
export function getDashboardFeatures(role?: string | null): DashboardFeatures {
  const admin = isAdminRole(role)
  return {
    statsEndpoint: admin ? "/api/admin/stats" : "/api/dashboard/stats",
    showAdminKpis: admin,
    showAuditLogs: admin,
    showCategoryQuickView: admin,
  }
}

/**
 * Returns the unified post-login destination for all roles.
 */
export function getPostLoginRedirect(_role?: string | null): string {
  return "/"
}

export const LEGACY_ADMIN_REDIRECTS = {
  "/admin": "/",
  "/admin/documents": "/documents",
  "/admin/upload": "/upload",
  "/admin/settings": "/settings",
} as const


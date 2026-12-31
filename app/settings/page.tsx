import { redirect } from "next/navigation"
import { currentUser } from "@/lib/auth"
import { isAdminRole, resolveSettingsTab } from "@/lib/role-navigation"
import { Sidebar } from "@/components/dashboard/sidebar"
import { Header } from "@/components/dashboard/header"
import { UnifiedSettingsContent } from "@/components/settings/unified-settings-content"

interface SettingsPageProps {
  searchParams?: Promise<{ tab?: string }>
}

export default async function SettingsPage({ searchParams }: SettingsPageProps) {
  const user = await currentUser()
  if (!user) redirect("/login")

  const resolvedSearchParams = searchParams ? await searchParams : undefined
  const initialTab = resolveSettingsTab(resolvedSearchParams?.tab, user.role)
  const isAdmin = isAdminRole(user.role)

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <Header
          title="Pengaturan Akun & Sistem"
          description="Kelola preferensi tampilan, informasi akun pegawai, dan konfigurasi sistem E-Arsip."
          badgeText={isAdmin ? "Admin" : undefined}
        />

        <div className="mt-4 md:mt-5">
          <UnifiedSettingsContent role={user.role} initialTab={initialTab} />
        </div>
      </main>
    </div>
  )
}

import { Sidebar } from "@/components/dashboard/sidebar"
import { Header } from "@/components/dashboard/header"
import { ProfileContent } from "@/components/profile/profile-content"

export default function SettingsPage() {
  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <Header
          title="Pengaturan Akun & Sistem"
          description="Kelola informasi pegawai, keamanan kata sandi, dan preferensi digitalisasi."
        />

        <div className="mt-4 md:mt-5">
          <ProfileContent />
        </div>
      </main>
    </div>
  )
}

import { Sidebar } from "@/components/dashboard/sidebar"
import { Header } from "@/components/dashboard/header"
import { HelpContent } from "@/components/help/help-content"

export default function HelpPage() {
  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <Header
          title="Pusat Bantuan & Panduan"
          description="Panduan penggunaan fitur E-Arsip, standar format naskah dinas, dan FAQ."
        />

        <div className="mt-4 md:mt-5">
          <HelpContent />
        </div>
      </main>
    </div>
  )
}

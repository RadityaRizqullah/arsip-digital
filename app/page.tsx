import { redirect } from "next/navigation"
import Link from "next/link"
import { UploadCloud } from "lucide-react"
import { currentUser } from "@/lib/auth"
import { Sidebar } from "@/components/dashboard/sidebar"
import { Header } from "@/components/dashboard/header"
import { DashboardContent } from "@/components/dashboard/dashboard-content"
import { Button } from "@/components/ui/button"

export default async function DashboardPage() {
  const user = await currentUser()
  if (!user) redirect("/login")

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <Header
          title="Dashboard E-Arsip Kelurahan"
          description="Sistem digitalisasi, penataan berkas, dan pencarian arsip cerdas terpadu."
          badgeText={user.role === "admin" ? "Admin" : undefined}
          actions={
            <Button
              asChild
              className="w-full sm:w-auto h-9 text-xs sm:text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors rounded-md shadow-xs gap-1.5"
            >
              <Link href="/upload">
                <UploadCloud className="w-4 h-4" />
                + Unggah Dokumen
              </Link>
            </Button>
          }
        />

        <DashboardContent role={user.role} />
      </main>
    </div>
  )
}

import { Sidebar } from "@/components/dashboard/sidebar"
import { Header } from "@/components/dashboard/header"
import { StatsCards } from "@/components/dashboard/stats-cards"
import { ArchiveAnalytics } from "@/components/dashboard/archive-analytics"
import { ArchiveCategories } from "@/components/dashboard/archive-categories"
import { RecentDocuments } from "@/components/dashboard/recent-documents"
import { ActivityFeed } from "@/components/dashboard/activity-feed"
import { QuickActions } from "@/components/dashboard/quick-actions"
import { Button } from "@/components/ui/button"
import { UploadCloud, Sparkles } from "lucide-react"
import Link from "next/link"

export default function DashboardPage() {
  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <Header
          title="Dashboard E-Arsip Kelurahan"
          description="Sistem digitalisasi, penataan berkas, dan pencarian arsip cerdas terpadu."
          actions={
            <>
              <Button
                asChild
                className="w-full sm:w-auto h-9 text-xs sm:text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-all duration-300 hover:shadow-lg hover:shadow-primary/30 hover:scale-105 rounded-xl gap-1.5"
              >
                <Link href="/upload">
                  <UploadCloud className="w-4 h-4" />
                  + Unggah Dokumen
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="w-full sm:w-auto h-9 text-xs sm:text-sm transition-all duration-300 hover:shadow-md hover:scale-105 bg-card rounded-xl gap-1.5 border-border"
              >
                <Link href="/search">
                  <Sparkles className="w-4 h-4 text-primary" />
                  Pencarian AI
                </Link>
              </Button>
            </>
          }
        />

        <div className="mt-4 md:mt-5 space-y-4">
          {/* Stats Cards Section */}
          <StatsCards />

          {/* Main Grid Content */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            {/* Left 2 Columns */}
            <div className="xl:col-span-2 space-y-4">
              <ArchiveCategories />
              <ArchiveAnalytics />
              <RecentDocuments />
            </div>

            {/* Right Column */}
            <div className="space-y-4">
              <QuickActions />
              <ActivityFeed />
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

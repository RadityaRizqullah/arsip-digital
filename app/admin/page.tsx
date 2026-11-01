"use client"

import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { AdminHeader } from "@/components/admin/admin-header"
import { UploadCloud } from "lucide-react"
import { Button } from "@/components/ui/button"
import { RecentDocuments, type RecentDoc } from "@/components/dashboard/recent-documents"
import { TotalDocumentsCard } from "@/components/dashboard/total-documents-card"
import { FileTypeDistribution, type FileTypeStat } from "@/components/dashboard/file-type-distribution"
import { Skeleton } from "@/components/ui/skeleton"
import Link from "next/link"
import { useState, useEffect } from "react"
import { useToast } from "@/hooks/use-toast"

interface DashboardData {
  total_documents: number
  recentDocs: RecentDoc[]
  fileTypeDistribution: FileTypeStat[]
}

function DashboardSkeleton() {
  return (
    <div className="mt-4 md:mt-5 space-y-4">
      <Skeleton className="h-28 w-full rounded-2xl" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    </div>
  )
}

export default function AdminDashboardPage() {
  const { toast } = useToast()
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadStats()
  }, [])

  const loadStats = async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/admin/stats")
      const json = await res.json()
      if (json.success) {
        setData({
          total_documents: json.stats?.total_documents ?? 0,
          recentDocs: json.recentDocs ?? [],
          fileTypeDistribution: json.fileTypeDistribution ?? [],
        })
      }
    } catch {
      toast({ variant: "destructive", title: "Gagal memuat statistik", description: "Silakan coba lagi." })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <AdminSidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <AdminHeader
          title="Admin Dashboard E-Arsip"
          description="Pusat kendali kearsipan, manajemen pengguna, statistik persuratan, dan pengelolaan kategori klasifikasi."
          badgeText="Dashboard"
          actions={
            <Button
              asChild
              className="w-full sm:w-auto h-9 text-xs sm:text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-all duration-300 hover:shadow-lg hover:shadow-primary/30 hover:scale-105 rounded-xl gap-1.5"
            >
              <Link href="/admin/upload">
                <UploadCloud className="w-4 h-4" />
                + Unggah Dokumen
              </Link>
            </Button>
          }
        />

        {loading ? (
          <DashboardSkeleton />
        ) : (
          <div className="mt-4 md:mt-5 space-y-4">
            {/* Total Documents */}
            <TotalDocumentsCard
              total={data?.total_documents ?? 0}
              viewAllHref="/admin/documents"
            />

            {/* Recent Documents + File Type Distribution */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <RecentDocuments
                  docs={data?.recentDocs ?? []}
                  viewAllHref="/admin/documents"
                />
              </div>
              <div>
                <FileTypeDistribution data={data?.fileTypeDistribution ?? []} />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

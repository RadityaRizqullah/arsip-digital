"use client"

import { Sidebar } from "@/components/dashboard/sidebar"
import { Header } from "@/components/dashboard/header"
import { RecentDocuments, type RecentDoc } from "@/components/dashboard/recent-documents"
import { TotalDocumentsCard } from "@/components/dashboard/total-documents-card"
import { FileTypeDistribution, type FileTypeStat } from "@/components/dashboard/file-type-distribution"
import { Button } from "@/components/ui/button"
import { UploadCloud } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"
import { Skeleton } from "@/components/ui/skeleton"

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

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch("/api/dashboard/stats")
      .then((r) => r.json())
      .then((json) => {
        if (json.success) {
          setData({
            total_documents: json.total_documents ?? 0,
            recentDocs: json.recentDocs ?? [],
            fileTypeDistribution: json.fileTypeDistribution ?? [],
          })
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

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
            <Button
              asChild
              className="w-full sm:w-auto h-9 text-xs sm:text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-all duration-300 hover:shadow-lg hover:shadow-primary/30 hover:scale-105 rounded-xl gap-1.5"
            >
              <Link href="/upload">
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
              viewAllHref="/documents"
            />

            {/* Recent Documents + File Type Distribution */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <RecentDocuments
                  docs={data?.recentDocs ?? []}
                  viewAllHref="/documents"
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

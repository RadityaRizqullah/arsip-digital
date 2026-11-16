"use client"

import { Sidebar } from "@/components/dashboard/sidebar"
import { Header } from "@/components/dashboard/header"
import { RecentDocuments, type RecentDoc } from "@/components/dashboard/recent-documents"
import { StatsCards, type StatItem } from "@/components/dashboard/stats-cards"
import { FileTypeDistribution, type FileTypeStat } from "@/components/dashboard/file-type-distribution"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  Clock,
  FolderKanban,
  RefreshCw,
  AlertCircle,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useState, useCallback } from "react"

interface StaffStats {
  total_documents: number
  archived_count: number
  needs_review_count: number
  total_categories: number
}

interface DashboardData {
  stats: StaffStats
  recentDocs: RecentDoc[]
  fileTypeDistribution: FileTypeStat[]
}

function DashboardSkeleton() {
  return (
    <div className="mt-4 md:mt-5 space-y-4 animate-pulse">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-28 w-full rounded-2xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/dashboard/stats")
      const json = await res.json()
      if (json.success) {
        setData({
          stats: {
            total_documents: json.stats?.total_documents ?? json.total_documents ?? 0,
            archived_count: json.stats?.archived_count ?? 0,
            needs_review_count: json.stats?.needs_review_count ?? 0,
            total_categories: json.stats?.total_categories ?? 0,
          },
          recentDocs: json.recentDocs ?? [],
          fileTypeDistribution: json.fileTypeDistribution ?? [],
        })
      } else {
        setError(json.error || "Gagal memuat ringkasan data")
      }
    } catch {
      setError("Terjadi kesalahan jaringan saat memuat statistik")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const statItems: StatItem[] = [
    {
      title: "Total Arsip Digital",
      value: data?.stats.total_documents ?? 0,
      description: "Dokumen aktif di kelurahan",
      icon: FileText,
      href: "/documents",
      isPrimary: true,
      badgeText: "Tersimpan",
      badgeVariant: "primary",
    },
    {
      title: "Dokumen Terarsip",
      value: data?.stats.archived_count ?? 0,
      description: "Status validasi lengkap",
      icon: CheckCircle2,
      href: "/documents?status=archived",
      badgeText: "Valid",
      badgeVariant: "success",
    },
    {
      title: "Perlu Tindakan",
      value: data?.stats.needs_review_count ?? 0,
      description: "Menunggu review / OCR",
      icon: Clock,
      href: "/my-documents",
      badgeText: (data?.stats.needs_review_count ?? 0) > 0 ? "Review" : "Nihil",
      badgeVariant: (data?.stats.needs_review_count ?? 0) > 0 ? "warning" : "default",
    },
    {
      title: "Kategori Layanan",
      value: data?.stats.total_categories ?? 0,
      description: "Jenis klasifikasi surat",
      icon: FolderKanban,
      href: "/documents",
      badgeText: "Aktif",
      badgeVariant: "primary",
    },
  ]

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
              className="w-full sm:w-auto h-9 text-xs sm:text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-all duration-300 hover:shadow-lg hover:shadow-primary/30 rounded-xl gap-1.5"
            >
              <Link href="/upload">
                <UploadCloud className="w-4 h-4" />
                + Unggah Dokumen
              </Link>
            </Button>
          }
        />

        {error ? (
          <div className="mt-4 p-5 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={loadData}
              className="text-xs border-destructive/30 hover:bg-destructive/15 gap-1.5 shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Coba Lagi
            </Button>
          </div>
        ) : loading ? (
          <DashboardSkeleton />
        ) : (
          <div className="mt-4 md:mt-5 space-y-4">
            {/* KPI Metric Cards */}
            <StatsCards items={statItems} />

            {/* Row 2: Recent Documents + File Type Distribution */}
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

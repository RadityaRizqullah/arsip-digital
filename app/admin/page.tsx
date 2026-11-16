"use client"

import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { AdminHeader } from "@/components/admin/admin-header"
import { RecentDocuments, type RecentDoc } from "@/components/dashboard/recent-documents"
import { StatsCards, type StatItem } from "@/components/dashboard/stats-cards"
import { FileTypeDistribution, type FileTypeStat } from "@/components/dashboard/file-type-distribution"
import { RecentAuditLogs, type RecentAuditLogItem } from "@/components/admin/recent-audit-logs"
import { AdminCategoryQuick, type QuickCategoryItem } from "@/components/admin/admin-category-quick"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  UploadCloud,
  FileText,
  FolderTree,
  ShieldCheck,
  Trash2,
  RefreshCw,
  AlertCircle,
} from "lucide-react"
import Link from "next/link"
import { useState, useEffect, useCallback } from "react"
import { useToast } from "@/hooks/use-toast"

interface AdminStats {
  total_documents: number
  total_categories: number
  trash_count: number
  recent_audit_count: number
  archived_count?: number
  needs_review_count?: number
}

interface AdminDashboardData {
  stats: AdminStats
  categories: QuickCategoryItem[]
  recentDocs: RecentDoc[]
  recentLogs: RecentAuditLogItem[]
  fileTypeDistribution: FileTypeStat[]
}

function AdminDashboardSkeleton() {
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
  const [data, setData] = useState<AdminDashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadStats = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/admin/stats")
      const json = await res.json()
      if (json.success) {
        setData({
          stats: {
            total_documents: json.stats?.total_documents ?? 0,
            total_categories: json.stats?.total_categories ?? 0,
            trash_count: json.stats?.trash_count ?? 0,
            recent_audit_count: json.stats?.recent_audit_count ?? 0,
            archived_count: json.stats?.archived_count ?? 0,
            needs_review_count: json.stats?.needs_review_count ?? 0,
          },
          categories: json.categories ?? [],
          recentDocs: json.recentDocs ?? [],
          recentLogs: json.recentLogs ?? [],
          fileTypeDistribution: json.fileTypeDistribution ?? [],
        })
      } else {
        const errMsg = json.error || "Gagal memuat statistik admin"
        setError(errMsg)
        toast({ variant: "destructive", title: "Gagal memuat statistik", description: errMsg })
      }
    } catch {
      const errMsg = "Terjadi gangguan jaringan saat memuat data"
      setError(errMsg)
      toast({ variant: "destructive", title: "Gangguan Server", description: errMsg })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    loadStats()
  }, [loadStats])

  const statItems: StatItem[] = [
    {
      title: "Total Arsip Digital",
      value: data?.stats.total_documents ?? 0,
      description: "Dokumen aktif di kelurahan",
      icon: FileText,
      href: "/admin/documents",
      isPrimary: true,
      badgeText: "Tersimpan",
      badgeVariant: "primary",
    },
    {
      title: "Kategori Klasifikasi",
      value: data?.stats.total_categories ?? 0,
      description: "Kode & jenis persuratan",
      icon: FolderTree,
      href: "/admin/categories",
      badgeText: "Aktif",
      badgeVariant: "primary",
    },
    {
      title: "Aktivitas Audit (24 Jam)",
      value: data?.stats.recent_audit_count ?? 0,
      description: "Log aktivitas & akses sistem",
      icon: ShieldCheck,
      href: "/admin/audit-log",
      badgeText: "Terekam",
      badgeVariant: "success",
    },
    {
      title: "Tempat Sampah",
      value: data?.stats.trash_count ?? 0,
      description: "Dokumen terhapus / ajuan",
      icon: Trash2,
      href: "/admin/trash",
      badgeText: (data?.stats.trash_count ?? 0) > 0 ? "Perlu Cek" : "Bersih",
      badgeVariant: (data?.stats.trash_count ?? 0) > 0 ? "destructive" : "default",
    },
  ]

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
              className="w-full sm:w-auto h-9 text-xs sm:text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-all duration-300 hover:shadow-lg hover:shadow-primary/30 rounded-xl gap-1.5"
            >
              <Link href="/admin/upload">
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
              onClick={loadStats}
              className="text-xs border-destructive/30 hover:bg-destructive/15 gap-1.5 shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Coba Lagi
            </Button>
          </div>
        ) : loading ? (
          <AdminDashboardSkeleton />
        ) : (
          <div className="mt-4 md:mt-5 space-y-4">
            {/* KPI Metric Cards */}
            <StatsCards items={statItems} />

            {/* Row 2: Recent Documents + File Type Distribution */}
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

            {/* Row 3: Recent Audit Logs + Category Quick View */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <RecentAuditLogs
                  logs={data?.recentLogs ?? []}
                  viewAllHref="/admin/audit-log"
                />
              </div>
              <div>
                <AdminCategoryQuick
                  categories={data?.categories ?? []}
                  viewAllHref="/admin/categories"
                />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

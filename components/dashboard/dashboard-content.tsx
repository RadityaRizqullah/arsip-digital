"use client"

import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import {
  FileText,
  CheckCircle2,
  Clock,
  FolderKanban,
  ShieldCheck,
  Trash2,
  RefreshCw,
  AlertCircle,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { RecentDocuments, type RecentDoc } from "@/components/dashboard/recent-documents"
import { StatsCards, type StatItem } from "@/components/dashboard/stats-cards"
import { FileTypeDistribution, type FileTypeStat } from "@/components/dashboard/file-type-distribution"
import { RecentAuditLogs, type RecentAuditLogItem } from "@/components/admin/recent-audit-logs"
import { AdminCategoryQuick, type QuickCategoryItem } from "@/components/admin/admin-category-quick"
import { getDashboardFeatures } from "@/lib/role-navigation"
import type { Role } from "@/lib/auth"

interface DashboardStats {
  total_documents: number
  archived_count: number
  needs_review_count: number
  total_categories: number
  trash_count?: number
  recent_audit_count?: number
}

interface DashboardData {
  stats: DashboardStats
  recentDocs: RecentDoc[]
  fileTypeDistribution: FileTypeStat[]
  categories: QuickCategoryItem[]
  recentLogs: RecentAuditLogItem[]
}

function DashboardSkeleton({ showAdmin }: { showAdmin: boolean }) {
  return (
    <div className="mt-4 md:mt-5 space-y-4 animate-pulse">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-28 w-full rounded-md" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <Skeleton className="h-80 w-full rounded-md" />
        </div>
        <Skeleton className="h-80 w-full rounded-md" />
      </div>
      {showAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <Skeleton className="h-64 w-full rounded-md" />
          </div>
          <Skeleton className="h-64 w-full rounded-md" />
        </div>
      )}
    </div>
  )
}

export function DashboardContent({ role }: { role: Role }) {
  const features = getDashboardFeatures(role)
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(features.statsEndpoint)
      const json = await res.json()
      if (json.success) {
        setData({
          stats: {
            total_documents: json.stats?.total_documents ?? json.total_documents ?? 0,
            archived_count: json.stats?.archived_count ?? 0,
            needs_review_count: json.stats?.needs_review_count ?? 0,
            total_categories: json.stats?.total_categories ?? 0,
            trash_count: json.stats?.trash_count ?? 0,
            recent_audit_count: json.stats?.recent_audit_count ?? 0,
          },
          recentDocs: json.recentDocs ?? [],
          fileTypeDistribution: json.fileTypeDistribution ?? [],
          categories: json.categories ?? [],
          recentLogs: json.recentLogs ?? [],
        })
      } else {
        setError(json.error || "Gagal memuat ringkasan data")
      }
    } catch {
      setError("Terjadi kesalahan jaringan saat memuat statistik")
    } finally {
      setLoading(false)
    }
  }, [features.statsEndpoint])

  useEffect(() => {
    loadData()
  }, [loadData])

  const sharedStatItems: StatItem[] = [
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
      href: features.showCategoryQuickView ? "/admin/categories" : "/documents",
      badgeText: "Aktif",
      badgeVariant: "primary",
    },
  ]

  const adminStatItems: StatItem[] = [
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

  if (error) {
    return (
      <div className="mt-4 p-4 rounded-md bg-destructive/5 border border-destructive/20 text-destructive flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs sm:text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={loadData}
          className="text-xs border-destructive/30 hover:bg-destructive/10 gap-1.5 shrink-0 rounded-md"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Coba Lagi
        </Button>
      </div>
    )
  }

  if (loading) {
    return <DashboardSkeleton showAdmin={features.showAdminKpis} />
  }

  return (
    <div className="mt-4 md:mt-5 space-y-4">
      {/* Shared KPI Metric Cards */}
      <StatsCards items={sharedStatItems} />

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

      {/* Admin-Only Monitoring Section */}
      {features.showAdminKpis && (
        <div className="space-y-4 pt-2 border-t border-border">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Ringkasan Administrasi Sistem
            </p>
            <Link
              href="/admin/audit-log"
              className="text-xs font-medium text-primary hover:underline"
            >
              Buka Audit Log
            </Link>
          </div>

          <StatsCards items={adminStatItems} />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {features.showAuditLogs && (
              <div className="lg:col-span-2">
                <RecentAuditLogs
                  logs={data?.recentLogs ?? []}
                  viewAllHref="/admin/audit-log"
                />
              </div>
            )}
            {features.showCategoryQuickView && (
              <div>
                <AdminCategoryQuick
                  categories={data?.categories ?? []}
                  viewAllHref="/admin/categories"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

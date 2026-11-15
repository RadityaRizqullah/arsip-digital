"use client"

import {
  LayoutDashboard,
  FolderKanban,
  UploadCloud,
  FolderTree,
  Users,
  ShieldCheck,
  ShieldAlert,
  Trash2,
  LogOut,
  Landmark,
  Shield,
  ArrowLeftRight,
  ExternalLink,
  Settings,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Badge } from "@/components/ui/badge"

interface AdminNavItem {
  icon: any
  label: string
  href: string
  description: string
  badge?: string | number
  badgeVariant?: "destructive" | "default"
}

const adminNavItems: AdminNavItem[] = [
  {
    icon: LayoutDashboard,
    label: "Admin Dashboard",
    href: "/admin",
    description: "Statistik & ringkasan kearsipan",
  },
  {
    icon: FolderKanban,
    label: "Document Management",
    href: "/admin/documents",
    description: "Daftar arsip, edit & kelola",
  },
  {
    icon: UploadCloud,
    label: "Upload Dokumen",
    href: "/admin/upload",
    description: "Unggah arsip & metadata baru",
  },
  {
    icon: FolderTree,
    label: "Kategori & Jenis Arsip",
    href: "/admin/categories",
    description: "Klasifikasi & retensi surat",
  },
  {
    icon: Users,
    label: "Manajemen Pegawai",
    href: "/admin/users",
    description: "Akun, peran & hak akses",
  },
  {
    icon: ShieldCheck,
    label: "Audit Log Sistem",
    href: "/admin/audit-log",
    description: "Rekam jejak aktivitas",
  },
  {
    icon: Trash2,
    label: "Tempat Sampah",
    href: "/admin/trash",
    badgeVariant: "destructive" as const,
    description: "Dokumen terhapus & persetujuan hapus",
  },
  {
    icon: Settings,
    label: "Pengaturan",
    href: "/admin/settings",
    description: "Konfigurasi sistem & AI suggest",
  },
]

export function AdminSidebar() {
  const [hoveredItem, setHoveredItem] = useState<string | null>(null)
  const pathname = usePathname()

  const isItemActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin"
    return pathname.startsWith(href)
  }

  return (
    <aside className="fixed top-0 left-0 w-64 bg-card border-r border-border p-4 h-screen overflow-y-auto lg:block z-30 flex flex-col justify-between">
      <div>
        {/* Brand Logo with Admin Shield */}
        <div className="flex items-center gap-3 mb-5 group">
          <Link href="/admin" className="flex items-center gap-3 w-full">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-primary-foreground shadow-md transition-transform group-hover:scale-105 duration-300 relative">
              <Landmark className="w-5 h-5" />
              <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-amber-500 rounded-full flex items-center justify-center text-[9px] font-bold text-white shadow">
                <Shield className="w-2.5 h-2.5" />
              </span>
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-bold text-foreground leading-tight tracking-tight">
                  E-Arsip Kelurahan
                </h1>
              </div>
              <div className="flex items-center gap-1 mt-0.5">
                <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400">
                  Admin Panel
                </span>
                <span className="text-[10px] text-muted-foreground font-medium">
                  Duren Tiga
                </span>
              </div>
            </div>
          </Link>
        </div>

        {/* Navigation Section */}
        <div className="space-y-1 mb-6">
          <p className="text-[11px] font-semibold text-muted-foreground px-3 mb-2 uppercase tracking-wider">
            Menu Administrator
          </p>
          {adminNavItems.map((item) => {
            const Icon = item.icon
            const isActive = isItemActive(item.href)
            const isHovered = hoveredItem === item.label

            return (
              <Link
                key={item.href}
                href={item.href}
                onMouseEnter={() => setHoveredItem(item.label)}
                onMouseLeave={() => setHoveredItem(null)}
                className={cn(
                  "flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all duration-200 relative group",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-sm shadow-primary/25 font-semibold"
                    : "text-foreground hover:bg-secondary",
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={cn(
                      "w-4 h-4 shrink-0 transition-transform duration-200",
                      isHovered && "scale-110",
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </div>
                {item.badge && (
                  <span
                    className={cn(
                      "text-[10px] px-1.5 py-0.5 rounded-full font-bold shrink-0 ml-1.5",
                      item.badgeVariant === "destructive"
                        ? isActive
                          ? "bg-destructive text-destructive-foreground"
                          : "bg-destructive/15 text-destructive"
                        : isActive
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-secondary text-muted-foreground",
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            )
          })}
        </div>

        {/* Portal Switch Link */}
        <div className="p-2.5 rounded-xl bg-muted/60 border border-border/80 mb-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
              <ArrowLeftRight className="w-3.5 h-3.5 text-primary" />
              Mode Tampilan
            </span>
          </div>
          <p className="text-[10px] text-muted-foreground mb-2">
            Beralih ke portal loket pelayanan umum
          </p>
          <Link
            href="/"
            className="flex items-center justify-center gap-1.5 w-full py-1.5 px-2 bg-card hover:bg-card/80 border border-border rounded-lg text-xs font-medium text-foreground transition-all shadow-xs"
          >
            <span>Buka Portal Pelayanan</span>
            <ExternalLink className="w-3 h-3 text-muted-foreground" />
          </Link>
        </div>
      </div>

      {/* Admin User Footer Profile */}
      <div className="pt-3 border-t border-border mt-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold text-xs shrink-0">
              BS
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-foreground truncate">
                Budi Santoso, S.STP
              </p>
              <p className="text-[10px] text-muted-foreground truncate">
                Super Administrator
              </p>
            </div>
          </div>
          <Link
            href="/logout"
            title="Keluar"
            className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </aside>
  )
}

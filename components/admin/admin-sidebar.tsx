"use client"

import {
  LayoutDashboard,
  FolderKanban,
  UploadCloud,
  FolderTree,
  Users,
  ShieldCheck,
  Trash2,
  Settings,
  ArrowRight,
} from "lucide-react"
import { AppSidebar, type SidebarNavSection } from "@/components/shared/app-sidebar"

const adminSections: SidebarNavSection[] = [
  {
    title: "Menu Utama",
    items: [
      {
        icon: LayoutDashboard,
        label: "Dashboard",
        href: "/admin",
      },
      {
        icon: FolderKanban,
        label: "Manajemen Dokumen",
        href: "/admin/documents",
      },
      {
        icon: UploadCloud,
        label: "Unggah Dokumen",
        href: "/admin/upload",
      },
      {
        icon: FolderTree,
        label: "Kategori & Jenis Arsip",
        href: "/admin/categories",
      },
      {
        icon: Users,
        label: "Manajemen Pegawai",
        href: "/admin/users",
      },
    ],
  },
  {
    title: "Pengaturan Sistem",
    items: [
      {
        icon: ShieldCheck,
        label: "Audit Log Sistem",
        href: "/admin/audit-log",
      },
      {
        icon: Trash2,
        label: "Tempat Sampah",
        href: "/admin/trash",
        badgeVariant: "destructive",
      },
      {
        icon: Settings,
        label: "Pengaturan",
        href: "/admin/settings",
      },
    ],
  },
]

export function AdminSidebar({ className }: { className?: string }) {
  return (
    <AppSidebar
      className={className}
      brand={{
        title: "E-Arsip Kelurahan",
        subtitle: "Duren Tiga",
        href: "/admin",
        badgeText: "Admin Panel",
        showAdminShield: true,
      }}
      sections={adminSections}
      switchCard={{
        title: "Portal Pegawai ASN",
        description: "Beralih ke manajemen arsip dan dokumen harian ASN.",
        buttonText: "Buka Portal ASN",
        href: "/",
        variant: "primary",
        icon: ArrowRight,
      }}
      showStorageMeter={false}
    />
  )
}

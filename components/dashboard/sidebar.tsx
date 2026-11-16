"use client"

import {
  LayoutDashboard,
  FolderKanban,
  Sparkles,
  UploadCloud,
  FileCheck2,
  UserCircle,
  HelpCircle,
  ArrowRight,
} from "lucide-react"
import { AppSidebar, type SidebarNavSection } from "@/components/shared/app-sidebar"

const staffSections: SidebarNavSection[] = [
  {
    title: "Menu Utama",
    items: [
      {
        icon: LayoutDashboard,
        label: "Dashboard",
        href: "/",
      },
      {
        icon: FolderKanban,
        label: "Dokumen Arsip",
        href: "/documents",
      },
      {
        icon: Sparkles,
        label: "Pencarian AI",
        badge: "Smart",
        href: "/search",
      },
      {
        icon: UploadCloud,
        label: "Unggah Dokumen",
        href: "/upload",
      },
      {
        icon: FileCheck2,
        label: "Dokumen Saya",
        href: "/my-documents",
      },
    ],
  },
  {
    title: "Pengaturan",
    items: [
      {
        icon: UserCircle,
        label: "Profil & Akun",
        href: "/profile",
      },
      {
        icon: HelpCircle,
        label: "Pusat Bantuan",
        href: "/help",
      },
    ],
  },
]

export function Sidebar({ className }: { className?: string }) {
  return (
    <AppSidebar
      className={className}
      brand={{
        title: "E-Arsip Kelurahan",
        subtitle: "Kel. Duren Tiga Digital",
        href: "/",
        showAdminShield: false,
      }}
      sections={staffSections}
      switchCard={{
        adminOnly: true,
        title: "Portal Admin",
        description: "Kelola arsip, kategori, pegawai & log audit sistem.",
        buttonText: "Buka Panel Admin",
        href: "/admin",
        variant: "amber",
        icon: ArrowRight,
      }}
      showStorageMeter={true}
    />
  )
}

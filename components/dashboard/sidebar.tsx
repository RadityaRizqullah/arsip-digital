"use client"

import {
  LayoutDashboard,
  FolderKanban,
  Sparkles,
  UploadCloud,
  FileCheck2,
  FolderTree,
  Users,
  ShieldCheck,
  Trash2,
  UserCircle,
  Settings,
  HelpCircle,
  type LucideIcon,
} from "lucide-react"
import { AppSidebar, type SidebarNavSection } from "@/components/shared/app-sidebar"
import { getSidebarSections, type SidebarIconKey } from "@/lib/role-navigation"

const ICON_MAP: Record<SidebarIconKey, LucideIcon> = {
  dashboard: LayoutDashboard,
  documents: FolderKanban,
  search: Sparkles,
  upload: UploadCloud,
  "my-documents": FileCheck2,
  categories: FolderTree,
  users: Users,
  "audit-log": ShieldCheck,
  trash: Trash2,
  profile: UserCircle,
  settings: Settings,
  help: HelpCircle,
}

const sectionsFor = (role?: string): SidebarNavSection[] => getSidebarSections(role).map((section) => ({
  title: section.title,
  items: section.items.map((item) => ({
    icon: ICON_MAP[item.icon],
    label: item.label,
    href: item.href,
    badge: item.badge,
    badgeVariant: item.badgeVariant,
  })),
}))

export function Sidebar({ className }: { className?: string }) {
  return (
    <AppSidebar
      className={className}
      brand={{
        title: "E-Arsip Kelurahan",
        subtitle: "Kel. Duren Tiga Digital",
        href: "/",
      }}
      sections={sectionsFor}
      showStorageMeter={true}
    />
  )
}

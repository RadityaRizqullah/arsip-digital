"use client"

import {
  LayoutDashboard,
  FolderKanban,
  Sparkles,
  UploadCloud,
  FileCheck2,
  UserCircle,
  HelpCircle,
  LogOut,
  Landmark,
  ShieldAlert,
  Shield,
  ArrowRight,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

const menuItems = [
  { icon: LayoutDashboard, label: "Dashboard", href: "/" },
  { icon: FolderKanban, label: "Dokumen Arsip", badge: "1.420", href: "/documents" },
  { icon: Sparkles, label: "Pencarian AI", badge: "Smart", href: "/search" },
  { icon: UploadCloud, label: "Unggah Dokumen", href: "/upload" },
  { icon: FileCheck2, label: "Dokumen Saya", badge: "8", href: "/my-documents" },
]

const generalItems = [
  { icon: UserCircle, label: "Profil & Akun", href: "/profile" },
  { icon: HelpCircle, label: "Pusat Bantuan", href: "/help" },
  { icon: LogOut, label: "Keluar", href: "/logout" },
]

export function Sidebar() {
  const [hoveredItem, setHoveredItem] = useState<string | null>(null)
  const pathname = usePathname()
  const [userRole, setUserRole] = useState<string | null>(null)

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.success) setUserRole(data.user.role)
      })
      .catch(() => {})
  }, [])

  const isItemActive = (href: string) => {
    if (href === "/") return pathname === "/"
    return pathname.startsWith(href)
  }

  return (
    <aside className="fixed top-0 left-0 w-64 bg-card border-r border-border p-4 h-screen overflow-y-auto lg:block z-30">
      {/* Brand Logo */}
      <div className="flex items-center gap-3 mb-6 group cursor-pointer">
        <Link href="/" className="flex items-center gap-3 w-full">
          <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-primary-foreground shadow-md transition-transform group-hover:scale-105 duration-300">
            <Landmark className="w-5 h-5" />
          </div>
          <div className="flex flex-col">
            <h1 className="text-base font-bold text-foreground leading-tight tracking-tight">
              E-Arsip Kelurahan
            </h1>
            <span className="text-[11px] font-medium text-muted-foreground">
              Kel. Sukajadi Digital
            </span>
          </div>
        </Link>
      </div>

      {/* Main Menu */}
      <div className="space-y-1 mb-6">
        <p className="text-[11px] font-semibold text-muted-foreground px-3 mb-2 uppercase tracking-wider">
          Menu Utama
        </p>
        {menuItems.map((item, index) => {
          const Icon = item.icon
          const isActive = isItemActive(item.href)
          const isHovered = hoveredItem === item.label

          return (
            <Link
              key={item.label}
              href={item.href}
              onMouseEnter={() => setHoveredItem(item.label)}
              onMouseLeave={() => setHoveredItem(null)}
              className={cn(
                "flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-300 relative group",
                isActive
                  ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                  : "text-foreground hover:bg-secondary",
              )}
            >
              <div className="flex items-center gap-3 relative z-10">
                <Icon
                  className={cn(
                    "w-4 h-4 transition-transform duration-300",
                    isHovered && "scale-110 rotate-3",
                  )}
                />
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span
                  className={cn(
                    "text-[11px] font-semibold px-2 py-0.5 rounded-full transition-all duration-300",
                    isActive
                      ? "bg-primary-foreground/20 text-primary-foreground"
                      : item.badge === "Smart"
                      ? "bg-accent/15 text-accent font-bold"
                      : "bg-muted text-muted-foreground group-hover:bg-background",
                  )}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          )
        })}
      </div>

      {/* General Menu */}
      <div className="space-y-1 mb-6">
        <p className="text-[11px] font-semibold text-muted-foreground px-3 mb-2 uppercase tracking-wider">
          Pengaturan
        </p>
        {generalItems.map((item) => {
          const Icon = item.icon
          const isActive = isItemActive(item.href)

          return (
            <Link
              key={item.label}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-300",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary",
              )}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </div>

      {/* Admin Switch Card */}
      {userRole === "admin" && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 mb-4">
          <div className="flex items-center gap-1.5 mb-1">
            <Shield className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
            <span className="text-xs font-bold text-foreground">Portal Admin</span>
          </div>
          <p className="text-[11px] text-muted-foreground mb-2 leading-snug">
            Kelola arsip, kategori, pegawai & log audit sistem.
          </p>
          <Link
            href="/admin"
            className="flex items-center justify-center gap-1.5 w-full py-1.5 px-3 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
          >
            <span>Buka Panel Admin</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      )}

      {/* Storage Capacity Mini Card */}
      <div className="mt-auto pt-2 border-t border-border">
        <div className="p-3.5 rounded-xl bg-muted/60 border border-border/80">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-foreground">Kapasitas Cloud</span>
            <span className="text-muted-foreground font-medium">3.8 GB / 10 GB</span>
          </div>
          <div className="w-full bg-border rounded-full h-1.5 overflow-hidden">
            <div className="bg-primary h-full rounded-full transition-all duration-500" style={{ width: "38%" }} />
          </div>
          <p className="text-[11px] text-muted-foreground mt-2 leading-tight">
            1.420 dokumen tersinkronisasi aman
          </p>
        </div>
      </div>
    </aside>
  )
}

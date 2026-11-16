"use client"

import {
  type LucideIcon,
  Landmark,
  Shield,
  ArrowRight,
  LogOut,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

export interface SidebarNavItem {
  icon: LucideIcon
  label: string
  href: string
  badge?: string | number
  badgeVariant?: "default" | "destructive" | "accent"
}

export interface SidebarNavSection {
  title: string
  items: SidebarNavItem[]
}

export interface SidebarSwitchCard {
  show?: boolean
  adminOnly?: boolean
  title: string
  description: string
  buttonText: string
  href: string
  variant?: "amber" | "primary"
  icon?: LucideIcon
}

export interface AppSidebarProps {
  className?: string
  brand: {
    title: string
    subtitle: string
    href: string
    badgeText?: string
    showAdminShield?: boolean
  }
  sections: SidebarNavSection[]
  switchCard?: SidebarSwitchCard
  showStorageMeter?: boolean
}

interface UserProfile {
  name: string
  role: string
  email?: string
}

function getInitials(name?: string | null): string {
  if (!name) return "U"
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function formatRole(role?: string | null): string {
  if (!role) return "Pegawai ASN"
  if (role.toLowerCase() === "admin") return "Super Administrator"
  return role.toUpperCase()
}

export function AppSidebar({
  className,
  brand,
  sections,
  switchCard,
  showStorageMeter = false,
}: AppSidebarProps) {
  const pathname = usePathname()
  const [user, setUser] = useState<UserProfile | null>(null)
  const [loadingUser, setLoadingUser] = useState(true)

  useEffect(() => {
    let mounted = true
    fetch("/api/me")
      .then((r) => r.json())
      .then((data) => {
        if (!mounted) return
        if (data.success && data.user) {
          setUser({
            name: data.user.name || "Pegawai",
            role: data.user.role || "staff",
            email: data.user.email,
          })
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoadingUser(false)
      })

    return () => {
      mounted = false
    }
  }, [])

  const isItemActive = (href: string) => {
    if (href === "/" || href === "/admin") return pathname === href
    return pathname.startsWith(href)
  }

  const isSwitchVisible =
    switchCard &&
    (switchCard.show !== undefined ? switchCard.show : true) &&
    (!switchCard.adminOnly || user?.role === "admin")

  const SwitchIcon = switchCard?.icon || ArrowRight

  return (
    <aside
      className={cn(
        "fixed top-0 left-0 w-64 bg-card border-r border-border p-4 h-screen overflow-y-auto lg:block z-30 flex flex-col justify-between select-none",
        className,
      )}
    >
      <div>
        {/* Brand Header */}
        <div className="mb-6 pb-4 border-b border-border">
          <Link href={brand.href} className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-md bg-primary flex items-center justify-center text-primary-foreground shrink-0 shadow-xs relative">
              <Landmark className="w-5 h-5" />
              {brand.showAdminShield && (
                <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-amber-500 rounded-full flex items-center justify-center text-[8px] font-bold text-white shadow-xs">
                  <Shield className="w-2 h-2" />
                </span>
              )}
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-semibold tracking-tight text-foreground truncate">
                  {brand.title}
                </span>
                {brand.badgeText && (
                  <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 shrink-0">
                    {brand.badgeText}
                  </span>
                )}
              </div>
              <span className="text-xs text-muted-foreground truncate font-normal">
                {brand.subtitle}
              </span>
            </div>
          </Link>
        </div>

        {/* Navigation Sections */}
        {sections.map((section) => (
          <div key={section.title} className="space-y-1 mb-5">
            <p className="text-[11px] font-medium text-muted-foreground px-2.5 mb-1.5 uppercase tracking-wider">
              {section.title}
            </p>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon
                const isActive = isItemActive(item.href)

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center justify-between px-2.5 py-2 rounded-md text-xs font-medium transition-colors relative group",
                      isActive
                        ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                        : "text-muted-foreground hover:text-foreground hover:bg-secondary",
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </div>

                    {item.badge !== undefined && (
                      <span
                        className={cn(
                          "text-[10px] font-medium px-1.5 py-0.2 rounded shrink-0 ml-1.5",
                          isActive
                            ? "bg-primary-foreground/20 text-primary-foreground"
                            : item.badgeVariant === "destructive"
                            ? "bg-destructive/10 text-destructive"
                            : item.badge === "Smart" || item.badgeVariant === "accent"
                            ? "bg-accent/10 text-accent font-semibold"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                )
              })}
            </div>
          </div>
        ))}

        {/* Portal Switch Card */}
        {isSwitchVisible && switchCard && (
          <div className="p-3 rounded-md border border-border bg-muted/40 mb-4">
            <div className="flex items-center gap-1.5 mb-1">
              {switchCard.variant === "primary" ? (
                <Landmark className="w-3.5 h-3.5 text-primary" />
              ) : (
                <Shield className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              )}
              <span className="text-xs font-semibold text-foreground">
                {switchCard.title}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground mb-2.5 leading-snug">
              {switchCard.description}
            </p>
            <Link
              href={switchCard.href}
              className={cn(
                "flex items-center justify-center gap-1.5 w-full py-1.5 px-2.5 rounded text-xs font-medium transition-colors border",
                switchCard.variant === "primary"
                  ? "bg-primary text-primary-foreground hover:bg-primary/90 border-transparent shadow-xs"
                  : "bg-background hover:bg-secondary text-foreground border-border",
              )}
            >
              <span>{switchCard.buttonText}</span>
              <SwitchIcon className="w-3 h-3" />
            </Link>
          </div>
        )}
      </div>

      {/* Footer Area */}
      <div className="mt-auto pt-3 border-t border-border">
        {/* Storage Capacity */}
        {showStorageMeter && (
          <div className="p-2.5 rounded-md bg-muted/50 border border-border mb-3">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-medium text-foreground text-[11px]">Kapasitas Arsip</span>
              <span className="text-muted-foreground text-[11px] font-mono tabular-nums">3.8 / 10 GB</span>
            </div>
            <div className="w-full bg-border rounded-full h-1 overflow-hidden">
              <div
                className="bg-primary h-full rounded-full transition-all duration-300"
                style={{ width: "38%" }}
              />
            </div>
            <p className="text-[10px] text-muted-foreground mt-1.5 leading-tight">
              1.420 dokumen tersinkronisasi aman
            </p>
          </div>
        )}

        {/* Dynamic User Profile Footer */}
        {loadingUser ? (
          <div className="flex items-center justify-between animate-pulse py-1">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <div className="w-7 h-7 rounded-md bg-muted shrink-0" />
              <div className="min-w-0 space-y-1 flex-1 pr-2">
                <div className="h-3 bg-muted rounded w-3/4" />
                <div className="h-2 bg-muted rounded w-1/2" />
              </div>
            </div>
            <div className="w-6 h-6 bg-muted rounded shrink-0" />
          </div>
        ) : (
          <div className="flex items-center justify-between py-1">
            <Link
              href="/profile"
              title="Lihat Profil"
              className="flex items-center gap-2.5 min-w-0 flex-1 hover:opacity-85 transition-opacity group"
            >
              <div className="w-7 h-7 rounded-md bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-semibold text-xs shrink-0">
                {getInitials(user?.name)}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                  {user?.name || "Pegawai ASN"}
                </p>
                <p className="text-[10px] text-muted-foreground truncate uppercase font-mono">
                  {formatRole(user?.role)}
                </p>
              </div>
            </Link>
            <Link
              href="/logout"
              title="Keluar dari akun"
              className="p-1.5 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0 ml-1"
            >
              <LogOut className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </aside>
  )
}

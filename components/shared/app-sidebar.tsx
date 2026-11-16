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
  const [hoveredItem, setHoveredItem] = useState<string | null>(null)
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
        "fixed top-0 left-0 w-64 bg-card border-r border-border p-4 h-screen overflow-y-auto lg:block z-30 flex flex-col justify-between",
        className,
      )}
    >
      <div>
        {/* Brand Header */}
        <div className="flex items-center gap-3 mb-6 group cursor-pointer">
          <Link href={brand.href} className="flex items-center gap-3 w-full">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-primary-foreground shadow-md transition-transform group-hover:scale-105 duration-300 relative shrink-0">
              <Landmark className="w-5 h-5" />
              {brand.showAdminShield && (
                <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-amber-500 rounded-full flex items-center justify-center text-[9px] font-bold text-white shadow">
                  <Shield className="w-2.5 h-2.5" />
                </span>
              )}
            </div>
            <div className="flex flex-col min-w-0">
              <h1 className="text-base font-bold text-foreground leading-tight tracking-tight truncate">
                {brand.title}
              </h1>
              <div className="flex items-center gap-1 mt-0.5">
                {brand.badgeText && (
                  <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 shrink-0">
                    {brand.badgeText}
                  </span>
                )}
                <span className="text-[11px] font-medium text-muted-foreground truncate">
                  {brand.subtitle}
                </span>
              </div>
            </div>
          </Link>
        </div>

        {/* Navigation Sections */}
        {sections.map((section) => (
          <div key={section.title} className="space-y-1 mb-6">
            <p className="text-[11px] font-semibold text-muted-foreground px-3 mb-2 uppercase tracking-wider">
              {section.title}
            </p>
            {section.items.map((item) => {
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
                    "flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-300 relative group",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20 font-semibold"
                      : "text-foreground hover:bg-secondary",
                  )}
                >
                  <div className="flex items-center gap-3 relative z-10 min-w-0">
                    <Icon
                      className={cn(
                        "w-4 h-4 shrink-0 transition-transform duration-300",
                        isHovered && "scale-110 rotate-3",
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>

                  {item.badge !== undefined && (
                    <span
                      className={cn(
                        "text-[11px] font-semibold px-2 py-0.5 rounded-full transition-all duration-300 shrink-0 ml-1.5",
                        isActive
                          ? "bg-primary-foreground/20 text-primary-foreground"
                          : item.badgeVariant === "destructive"
                          ? "bg-destructive/15 text-destructive font-bold"
                          : item.badge === "Smart" || item.badgeVariant === "accent"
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
        ))}

        {/* Portal Switch Card */}
        {isSwitchVisible && switchCard && (
          <div
            className={cn(
              "p-3 rounded-xl border mb-4 transition-colors",
              switchCard.variant === "primary"
                ? "bg-primary/10 border-primary/20"
                : "bg-amber-500/10 border-amber-500/20",
            )}
          >
            <div className="flex items-center gap-1.5 mb-1">
              {switchCard.variant === "primary" ? (
                <Landmark className="w-3.5 h-3.5 text-primary" />
              ) : (
                <Shield className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
              )}
              <span className="text-xs font-bold text-foreground">
                {switchCard.title}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground mb-2 leading-snug">
              {switchCard.description}
            </p>
            <Link
              href={switchCard.href}
              className={cn(
                "flex items-center justify-center gap-1.5 w-full py-1.5 px-3 rounded-lg text-xs font-semibold shadow-xs transition-colors",
                switchCard.variant === "primary"
                  ? "bg-primary hover:bg-primary/90 text-primary-foreground"
                  : "bg-amber-600 hover:bg-amber-700 text-white",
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
        {/* Storage Capacity (for staff/general view) */}
        {showStorageMeter && (
          // ponytail: static storage meter stats. Upgrade to dynamic quota endpoint when backend API ready.
          <div className="p-3.5 rounded-xl bg-muted/60 border border-border/80 mb-3">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-foreground">Kapasitas Cloud</span>
              <span className="text-muted-foreground font-medium">3.8 GB / 10 GB</span>
            </div>
            <div className="w-full bg-border rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-primary h-full rounded-full transition-all duration-500"
                style={{ width: "38%" }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground mt-2 leading-tight">
              1.420 dokumen tersinkronisasi aman
            </p>
          </div>
        )}

        {/* Dynamic User Profile Footer */}
        {loadingUser ? (
          <div className="flex items-center justify-between animate-pulse py-1">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-8 h-8 rounded-full bg-muted shrink-0" />
              <div className="min-w-0 space-y-1.5 flex-1 pr-2">
                <div className="h-3 bg-muted rounded w-3/4" />
                <div className="h-2.5 bg-muted rounded w-1/2" />
              </div>
            </div>
            <div className="w-7 h-7 bg-muted rounded-lg shrink-0" />
          </div>
        ) : (
          <div className="flex items-center justify-between py-1">
            <Link
              href="/profile"
              title="Lihat Profil"
              className="flex items-center gap-2.5 min-w-0 flex-1 hover:opacity-85 transition-opacity group"
            >
              <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold text-xs shrink-0 group-hover:border-primary/40 transition-colors">
                {getInitials(user?.name)}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                  {user?.name || "Pegawai ASN"}
                </p>
                <p className="text-[10px] text-muted-foreground truncate">
                  {formatRole(user?.role)}
                </p>
              </div>
            </Link>
            <Link
              href="/logout"
              title="Keluar"
              className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0 ml-1"
            >
              <LogOut className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </aside>
  )
}

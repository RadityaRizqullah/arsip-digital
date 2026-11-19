"use client"

import { Search, Bell, Shield, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Badge } from "@/components/ui/badge"
import { AdminMobileNav } from "./admin-mobile-nav"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import type { ReactNode } from "react"

interface AdminHeaderProps {
  title: string
  description: string
  actions?: ReactNode
  badgeText?: string
}

interface UserProfile {
  name: string
  role: string
}

function getInitials(name?: string | null): string {
  if (!name) return "AD"
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function AdminHeader({ title, description, actions, badgeText }: AdminHeaderProps) {
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState("")
  const [user, setUser] = useState<UserProfile | null>(null)

  useEffect(() => {
    fetch("/api/me")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.user) {
          setUser({
            name: data.user.name || "Administrator",
            role: data.user.role || "admin",
          })
        }
      })
      .catch(() => { })
  }, [])

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      router.push(`/admin/documents?q=${encodeURIComponent(searchQuery.trim())}`)
    } else {
      router.push("/admin/documents")
    }
  }

  return (
    <header className="space-y-4 mb-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1">
          <AdminMobileNav />

          <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari arsip admin, NIK pemohon, nomor surat..."
              className="pl-9 pr-4 h-9 bg-card border-border rounded-md text-xs sm:text-sm focus-visible:ring-1 shadow-xs"
            />
          </form>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Status Server / Kelurahan */}
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-xs font-medium font-mono">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
            Server Aktif
          </div>

          {/* Notifications Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative hover:bg-secondary rounded-md w-9 h-9 border border-border"
              >
                <Bell className="w-4 h-4 text-foreground" />
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-destructive rounded-full" />
                <span className="sr-only">Notifikasi Admin</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 rounded-md p-1.5 shadow-md border-border">
              <DropdownMenuLabel className="font-semibold text-xs flex items-center justify-between px-2 py-1 text-muted-foreground uppercase tracking-wider">
                <span>Notifikasi Sistem</span>
                <Badge variant="outline" className="text-[10px] text-primary border-primary/30">
                  Audit Baru
                </Badge>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="space-y-0.5">
                <DropdownMenuItem
                  className="flex flex-col items-start gap-1 p-2 rounded-md cursor-pointer
    hover:bg-secondary focus:bg-secondary focus:text-foreground
    transition-colors duration-150"
                >
                  <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                    <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span>Dokumen Masuk Menunggu Validasi</span>
                  </div>

                  <span className="text-[11px] text-muted-foreground pl-[22px]">
                    Surat Keterangan Usaha - Warung Barokah
                  </span>

                  <span className="text-[10px] text-muted-foreground pl-[22px] font-mono">
                    10 menit yang lalu
                  </span>
                </DropdownMenuItem>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Admin Avatar Link */}
          <Link
            href="/profile"
            className="flex items-center gap-2 pl-1 rounded-md py-1 pr-1.5 hover:bg-secondary transition-colors"
          >
            <Avatar className="w-8 h-8 rounded-md border border-border">
              <AvatarFallback className="bg-amber-500/10 text-amber-700 dark:text-amber-400 font-semibold text-xs rounded-md">
                {getInitials(user?.name)}
              </AvatarFallback>
            </Avatar>
            <div className="hidden xl:flex flex-col text-left min-w-0">
              <span className="text-xs font-semibold text-foreground leading-tight truncate max-w-[130px]">
                {user?.name || "Administrator"}
              </span>
              <span className="text-[10px] text-amber-700 dark:text-amber-400 font-mono font-medium truncate">
                Super Admin
              </span>
            </div>
          </Link>
        </div>
      </div>

      {/* Page Title & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
              {title}
            </h1>
            {badgeText && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 font-mono">
                {badgeText}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5 max-w-2xl">
            {description}
          </p>
        </div>
        {actions && (
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
            {actions}
          </div>
        )}
      </div>
    </header>
  )
}

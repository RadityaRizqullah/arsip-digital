"use client"

import { Search, Bell, Shield, User, FileText, CheckCircle2, ShieldAlert, ArrowLeft } from "lucide-react"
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
import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import type { ReactNode } from "react"

interface AdminHeaderProps {
  title: string
  description: string
  actions?: ReactNode
  badgeText?: string
}

export function AdminHeader({ title, description, actions, badgeText }: AdminHeaderProps) {
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState("")

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      router.push(`/admin/documents?q=${encodeURIComponent(searchQuery.trim())}`)
    } else {
      router.push("/admin/documents")
    }
  }

  return (
    <header className="space-y-3 md:space-y-4 mb-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1">
          <AdminMobileNav />

          <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari arsip admin, NIK pemohon, nomor surat..."
              className="pl-9 pr-4 h-9 bg-card border-border rounded-xl text-xs sm:text-sm focus-visible:ring-primary shadow-xs"
            />
          </form>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Status Server / Kelurahan */}
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-xs font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            Server Aktif
          </div>

          {/* Notifications Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative hover:bg-secondary transition-all rounded-xl w-9 h-9 border border-border/60"
              >
                <Bell className="w-4 h-4 text-foreground" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-destructive rounded-full" />
                <span className="sr-only">Notifikasi Admin</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 rounded-xl p-2 shadow-lg border-border">
              <DropdownMenuLabel className="font-semibold text-sm flex items-center justify-between">
                <span>Notifikasi Sistem</span>
                <Badge variant="outline" className="text-[10px] text-primary border-primary/30">
                  3 Baru
                </Badge>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="space-y-1">
                <DropdownMenuItem className="flex flex-col items-start gap-1 p-2 rounded-lg cursor-pointer">
                  <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                    <FileText className="w-3.5 h-3.5 text-primary" />
                    <span>Upload Baru Menunggu Validasi</span>
                  </div>
                  <span className="text-[11px] text-muted-foreground pl-5.5">
                    Surat Keterangan Usaha - Warung Barokah
                  </span>
                  <span className="text-[10px] text-muted-foreground pl-5.5">
                    10 menit yang lalu
                  </span>
                </DropdownMenuItem>

                <DropdownMenuItem className="flex flex-col items-start gap-1 p-2 rounded-lg cursor-pointer">
                  <div className="flex items-center gap-2 text-xs font-medium text-amber-600 dark:text-amber-400">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Dokumen Dipindahkan ke Trash</span>
                  </div>
                  <span className="text-[11px] text-muted-foreground pl-5.5">
                    Draft SKU Percobaan No. 503/039
                  </span>
                  <span className="text-[10px] text-muted-foreground pl-5.5">
                    1 jam yang lalu
                  </span>
                </DropdownMenuItem>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild className="p-0">
                <Link
                  href="/admin/audit-log"
                  className="w-full text-center py-1.5 text-xs text-primary font-medium hover:underline justify-center"
                >
                  Lihat Seluruh Log Aktivitas
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* User Profile Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-2 p-1 rounded-xl hover:bg-secondary transition-all outline-none">
                <Avatar className="w-9 h-9 border-2 border-primary/20 cursor-pointer">
                  <AvatarFallback className="bg-primary text-primary-foreground font-semibold text-xs">
                    ADM
                  </AvatarFallback>
                </Avatar>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-xl shadow-lg border-border">
              <DropdownMenuLabel>
                <div className="flex flex-col space-y-0.5">
                  <p className="text-xs font-semibold text-foreground">Budi Santoso, S.STP</p>
                  <p className="text-[11px] text-muted-foreground">Admin Kearsipan Kelurahan</p>
                  <span className="text-[10px] text-primary font-mono mt-1">NIP: 198807212010011005</span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/admin/users" className="cursor-pointer text-xs">
                  <User className="w-3.5 h-3.5 mr-2 text-muted-foreground" />
                  Kelola Pegawai
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/" className="cursor-pointer text-xs">
                  <ArrowLeft className="w-3.5 h-3.5 mr-2 text-muted-foreground" />
                  Kembali ke Portal Warga
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/logout" className="cursor-pointer text-xs text-destructive focus:text-destructive">
                  Keluar dari Sistem
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Page Title & Context Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1 border-b border-border/40 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              {title}
            </h1>
            {badgeText && (
              <Badge variant="secondary" className="text-[11px] font-medium bg-primary/10 text-primary border-primary/20">
                {badgeText}
              </Badge>
            )}
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 max-w-2xl">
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

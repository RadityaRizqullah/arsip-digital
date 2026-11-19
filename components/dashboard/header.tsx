"use client"

import { Search, Bell, Sparkles, FileText, CheckCircle2 } from "lucide-react"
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
import { MobileNav } from "./mobile-nav"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import type { ReactNode } from "react"

interface HeaderProps {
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
  if (!name) return "ASN"
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function Header({ title, description, actions, badgeText }: HeaderProps) {
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState("")
  const [user, setUser] = useState<UserProfile | null>(null)

  useEffect(() => {
    fetch("/api/me")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.user) {
          setUser({
            name: data.user.name || "Pegawai ASN",
            role: data.user.role || "staff",
          })
        }
      })
      .catch(() => { })
  }, [])

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`)
    } else {
      router.push("/search")
    }
  }

  return (
    <header className="space-y-4 mb-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1">
          <MobileNav />

          <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari arsip berdasarkan nomor surat, perihal, nama..."
              className="pl-9 pr-14 h-9 text-xs sm:text-sm bg-card border-border rounded-md shadow-xs focus-visible:ring-1"
            />
            <kbd className="hidden md:inline-flex items-center gap-0.5 absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground bg-muted border border-border rounded">
              <span>⌘</span>K
            </kbd>
          </form>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* AI Semantic Search Shortcut */}
          <Button
            variant="outline"
            size="sm"
            asChild
            className="hidden sm:inline-flex h-9 rounded-md border-border text-foreground hover:bg-secondary text-xs font-medium"
          >
            <Link href="/search">
              <Sparkles className="w-3.5 h-3.5 mr-1.5 text-primary" />
              Pencarian Semantik
            </Link>
          </Button>

          {/* Notifications Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative hover:bg-secondary rounded-md h-9 w-9 border border-border"
                aria-label="Lihat notifikasi arsip"
              >
                <Bell className="w-4 h-4 text-foreground" />
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-emerald-600 rounded-full" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 p-1.5 rounded-md shadow-md border-border">
              <DropdownMenuLabel className="font-semibold text-xs text-muted-foreground px-2 py-1 uppercase tracking-wider">
                Notifikasi Arsip
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="space-y-0.5">
                <DropdownMenuItem
                  className="flex items-start gap-2.5 p-2 rounded-md cursor-pointer
    hover:bg-secondary focus:bg-secondary focus:text-foreground
    transition-colors duration-150"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-600">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </div>

                  <div className="flex-1 text-xs">
                    <p className="font-medium text-foreground">
                      Dokumen Terverifikasi
                    </p>
                    <p className="line-clamp-1 text-[11px] text-muted-foreground">
                      Surat Domisili PT Cahaya Abadi
                    </p>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      10 menit yang lalu
                    </span>
                  </div>
                </DropdownMenuItem>

                <DropdownMenuItem
                  className="flex items-start gap-2.5 p-2 rounded-md cursor-pointer
    hover:bg-secondary focus:bg-secondary focus:text-foreground
    transition-colors duration-150"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-sky-500/10 text-sky-600">
                    <FileText className="h-3.5 w-3.5" />
                  </div>

                  <div className="flex-1 text-xs">
                    <p className="font-medium text-foreground">
                      OCR Selesai Diproses
                    </p>
                    <p className="line-clamp-1 text-[11px] text-muted-foreground">
                      Surat Pengantar SKCK - Fajar Pratama
                    </p>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      30 menit yang lalu
                    </span>
                  </div>
                </DropdownMenuItem>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* User Profile Avatar Link */}
          <Link
            href="/profile"
            className="flex items-center gap-2 pl-1 rounded-md py-1 pr-1.5 hover:bg-secondary transition-colors"
          >
            <Avatar className="w-8 h-8 rounded-md border border-border">
              <AvatarFallback className="bg-primary/10 text-primary font-semibold text-xs rounded-md">
                {getInitials(user?.name)}
              </AvatarFallback>
            </Avatar>
            <div className="hidden xl:flex flex-col text-left min-w-0">
              <span className="text-xs font-semibold text-foreground leading-tight truncate max-w-[130px]">
                {user?.name || "Pegawai ASN"}
              </span>
              <span className="text-[10px] text-muted-foreground font-mono uppercase truncate">
                {user?.role === "admin" ? "Administrator" : "Staf Pelayanan"}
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
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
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

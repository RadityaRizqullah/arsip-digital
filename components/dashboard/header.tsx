"use client"

import { Search, Bell, Sparkles, User, FileText, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MobileNav } from "./mobile-nav"
import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import type { ReactNode } from "react"

interface HeaderProps {
  title: string
  description: string
  actions?: ReactNode
  badgeText?: string
}

export function Header({ title, description, actions, badgeText }: HeaderProps) {
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState("")

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`)
    } else {
      router.push("/search")
    }
  }

  return (
    <header className="space-y-3 md:space-y-4 mb-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1">
          <MobileNav />

          <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari arsip, no surat, NIK, nama..."
              className="pl-9 pr-14 h-9 text-xs sm:text-sm bg-card border-border transition-all duration-300 focus:shadow-lg focus:shadow-primary/10 rounded-xl"
            />
            <button
              type="submit"
              className="hidden md:inline-flex items-center gap-1 absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-semibold text-primary bg-primary/10 hover:bg-primary/20 rounded border border-primary/20 transition-colors"
            >
              <Sparkles className="w-2.5 h-2.5" />
              AI
            </button>
          </form>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Quick AI Search Button */}
          <Button
            variant="outline"
            size="sm"
            asChild
            className="hidden sm:inline-flex h-9 rounded-xl border-primary/20 text-foreground hover:bg-primary/10 hover:text-primary transition-all duration-300"
          >
            <Link href="/search">
              <Sparkles className="w-3.5 h-3.5 mr-1.5 text-primary" />
              AI Search
            </Link>
          </Button>

          {/* Notifications Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative hover:bg-secondary transition-all duration-300 rounded-xl h-9 w-9 border border-border/60"
              >
                <Bell className="w-4 h-4" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-emerald-500 rounded-full ring-2 ring-card animate-pulse" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 p-2 rounded-xl shadow-lg border-border">
              <DropdownMenuLabel className="font-semibold text-xs text-muted-foreground px-2 py-1.5 uppercase">
                Notifikasi Arsip
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="space-y-1">
                <DropdownMenuItem className="p-2.5 rounded-lg cursor-pointer hover:bg-secondary flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div className="flex-1 text-xs">
                    <p className="font-semibold text-foreground">Dokumen Terverifikasi</p>
                    <p className="text-muted-foreground line-clamp-1">Surat Domisili PT Cahaya Abadi</p>
                    <span className="text-[10px] text-muted-foreground">10 menit yang lalu</span>
                  </div>
                </DropdownMenuItem>
                <DropdownMenuItem className="p-2.5 rounded-lg cursor-pointer hover:bg-secondary flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="flex-1 text-xs">
                    <p className="font-semibold text-foreground">OCR Selesai Diproses</p>
                    <p className="text-muted-foreground line-clamp-1">Surat Pengantar SKCK - Fajar Pratama</p>
                    <span className="text-[10px] text-muted-foreground">30 menit yang lalu</span>
                  </div>
                </DropdownMenuItem>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* User Profile Avatar */}
          <Link href="/profile" className="flex items-center gap-2 pl-1 group">
            <Avatar className="w-9 h-9 border border-border transition-transform duration-300 group-hover:scale-105 group-hover:shadow-md">
              <AvatarImage src="/professional-avatar.jpg" alt="Budi Santoso" />
              <AvatarFallback className="bg-primary/10 text-primary font-semibold text-xs">
                BS
              </AvatarFallback>
            </Avatar>
            <div className="hidden xl:flex flex-col text-left">
              <span className="text-xs font-bold text-foreground leading-tight group-hover:text-primary transition-colors">
                Budi Santoso
              </span>
              <span className="text-[10px] text-muted-foreground font-medium">
                Staf Pelayanan
              </span>
            </div>
          </Link>
        </div>
      </div>

      {/* Page Title & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1 border-b border-border/40 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              {title}
            </h1>
            {badgeText && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20">
                {badgeText}
              </span>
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

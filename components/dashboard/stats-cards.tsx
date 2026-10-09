"use client"

import { FileText, CheckCircle2, Clock, FolderKanban, TrendingUp, ArrowUpRight } from "lucide-react"
import { Card } from "@/components/ui/card"
import { useState } from "react"
import Link from "next/link"

const stats = [
  {
    title: "Total Arsip Digital",
    value: "1.420",
    description: "Dokumen tersimpan aman",
    growth: "+14.2% bln ini",
    icon: FileText,
    href: "/documents",
    bgColor: "bg-primary",
    textColor: "text-primary-foreground",
    accentColor: "bg-white/20 text-primary-foreground",
    delay: "0ms",
  },
  {
    title: "Dokumen Terverifikasi",
    value: "1.385",
    description: "Telah divalidasi & bernomor",
    growth: "97.5% Terarsip",
    icon: CheckCircle2,
    href: "/documents",
    bgColor: "bg-card",
    textColor: "text-foreground",
    accentColor: "bg-emerald-500/10 text-emerald-600",
    delay: "100ms",
  },
  {
    title: "Perlu Review OCR",
    value: "27",
    description: "Menunggu verifikasi metadata",
    growth: "Perlu Tindakan",
    icon: Clock,
    href: "/my-documents",
    bgColor: "bg-card",
    textColor: "text-foreground",
    accentColor: "bg-amber-500/10 text-amber-600",
    delay: "200ms",
  },
  {
    title: "Kategori Layanan",
    value: "6",
    description: "Jenis arsip persuratan",
    growth: "Terstruktur",
    icon: FolderKanban,
    href: "/documents",
    bgColor: "bg-card",
    textColor: "text-foreground",
    accentColor: "bg-blue-500/10 text-blue-600",
    delay: "300ms",
  },
]

export function StatsCards() {
  const [hoveredCard, setHoveredCard] = useState<number | null>(null)

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {stats.map((stat, index) => {
        const Icon = stat.icon
        const isPrimary = stat.bgColor === "bg-primary"

        return (
          <Link key={stat.title} href={stat.href}>
            <Card
              onMouseEnter={() => setHoveredCard(index)}
              onMouseLeave={() => setHoveredCard(null)}
              style={{ animationDelay: stat.delay }}
              className={`${stat.bgColor} ${stat.textColor} p-4.5 rounded-2xl transition-all duration-300 ease-out animate-slide-in-up cursor-pointer border border-border/70 ${
                hoveredCard === index
                  ? "scale-[1.02] shadow-xl ring-2 ring-primary/20"
                  : "shadow-sm hover:shadow-md"
              }`}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="space-y-0.5">
                  <h3
                    className={`text-xs font-semibold ${
                      isPrimary ? "text-primary-foreground/80" : "text-muted-foreground"
                    }`}
                  >
                    {stat.title}
                  </h3>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl lg:text-3xl font-bold tracking-tight">
                      {stat.value}
                    </span>
                  </div>
                </div>

                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center transition-transform duration-300 ${
                    hoveredCard === index ? "scale-110 rotate-6" : ""
                  } ${stat.accentColor}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-2 border-t border-border/40">
                <span
                  className={`text-[11px] font-medium truncate ${
                    isPrimary ? "text-primary-foreground/90" : "text-muted-foreground"
                  }`}
                >
                  {stat.description}
                </span>
                <span
                  className={`inline-flex items-center text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                    isPrimary
                      ? "bg-white/20 text-white"
                      : "bg-muted text-foreground"
                  }`}
                >
                  {stat.growth}
                </span>
              </div>
            </Card>
          </Link>
        )
      })}
    </div>
  )
}

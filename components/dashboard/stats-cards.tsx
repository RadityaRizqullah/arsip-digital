"use client"

import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { type LucideIcon } from "lucide-react"
import Link from "next/link"
import { cn } from "@/lib/utils"

export interface StatItem {
  title: string
  value: number | string
  description: string
  badgeText?: string
  badgeVariant?: "default" | "success" | "warning" | "destructive" | "primary"
  icon: LucideIcon
  href: string
  isPrimary?: boolean
}

export interface StatsCardsProps {
  items: StatItem[]
  loading?: boolean
}

function getBadgeClasses(variant?: StatItem["badgeVariant"]) {
  switch (variant) {
    case "success":
      return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
    case "warning":
      return "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
    case "destructive":
      return "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20"
    case "primary":
      return "bg-primary/10 text-primary border-primary/20"
    default:
      return "bg-muted text-muted-foreground border-border"
  }
}

export function StatsCards({ items, loading }: StatsCardsProps) {
  // ponytail: fixed 4-metric KPI grid. Upgrade to configurable widget dashboard when user role customizer added.
  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-28 w-full rounded-md" />
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
      {items.map((stat) => {
        const Icon = stat.icon

        return (
          <Link key={stat.title} href={stat.href} className="block group">
            <Card className="p-4 rounded-md border border-border bg-card hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex flex-col justify-between h-full shadow-2xs">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-medium text-muted-foreground line-clamp-1">
                    {stat.title}
                  </span>
                  <div className="w-7 h-7 rounded bg-secondary text-primary flex items-center justify-center shrink-0 border border-border/50">
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                </div>

                <div className="flex items-baseline gap-2">
                  <p className="text-2xl font-bold tracking-tight text-foreground font-mono tabular-nums">
                    {typeof stat.value === "number"
                      ? stat.value.toLocaleString("id-ID")
                      : stat.value}
                  </p>
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center justify-between text-[11px] gap-2">
                <span className="truncate text-muted-foreground font-normal">
                  {stat.description}
                </span>

                {stat.badgeText && (
                  <span
                    className={cn(
                      "px-1.5 py-0.2 rounded font-medium text-[10px] shrink-0 border font-mono",
                      getBadgeClasses(stat.badgeVariant),
                    )}
                  >
                    {stat.badgeText}
                  </span>
                )}
              </div>
            </Card>
          </Link>
        )
      })}
    </div>
  )
}

"use client"

import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { ArrowUpRight, type LucideIcon } from "lucide-react"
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

function getBadgeClasses(variant?: StatItem["badgeVariant"], isPrimary?: boolean) {
  if (isPrimary) {
    return "bg-white/20 text-primary-foreground border-white/20"
  }
  switch (variant) {
    case "success":
      return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
    case "warning":
      return "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
    case "destructive":
      return "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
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
          <Skeleton key={i} className="h-28 w-full rounded-2xl" />
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
      {items.map((stat) => {
        const Icon = stat.icon
        const isPrimary = stat.isPrimary

        return (
          <Link key={stat.title} href={stat.href} className="block group">
            <Card
              className={cn(
                "p-4 sm:p-5 rounded-2xl border transition-all duration-300 relative overflow-hidden flex flex-col justify-between h-full shadow-xs hover:shadow-md",
                isPrimary
                  ? "bg-primary text-primary-foreground border-primary/20"
                  : "bg-card text-card-foreground border-border/80 hover:border-primary/40",
              )}
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span
                    className={cn(
                      "text-xs font-medium line-clamp-1",
                      isPrimary ? "text-primary-foreground/80" : "text-muted-foreground",
                    )}
                  >
                    {stat.title}
                  </span>
                  <div
                    className={cn(
                      "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110",
                      isPrimary
                        ? "bg-white/20 text-primary-foreground"
                        : "bg-primary/10 text-primary",
                    )}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                </div>

                <div className="flex items-baseline gap-2">
                  <p className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                    {typeof stat.value === "number"
                      ? stat.value.toLocaleString("id-ID")
                      : stat.value}
                  </p>
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t flex items-center justify-between text-[11px] gap-2 border-inherit/20">
                <span
                  className={cn(
                    "truncate",
                    isPrimary ? "text-primary-foreground/75" : "text-muted-foreground",
                  )}
                >
                  {stat.description}
                </span>

                {stat.badgeText && (
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded-md font-semibold text-[10px] shrink-0 border",
                      getBadgeClasses(stat.badgeVariant, isPrimary),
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

"use client"

import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { FolderTree, ArrowRight, Layers } from "lucide-react"
import Link from "next/link"

export interface QuickCategoryItem {
  id: string
  code: string
  name: string
  description?: string
}

interface AdminCategoryQuickProps {
  categories: QuickCategoryItem[]
  viewAllHref?: string
}

export function AdminCategoryQuick({
  categories,
  viewAllHref = "/admin/categories",
}: AdminCategoryQuickProps) {
  return (
    <Card className="p-5 rounded-2xl border border-border/80 shadow-xs hover:shadow-md transition-all duration-300">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base md:text-lg font-bold text-foreground flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary" />
            Klasifikasi Arsip
          </h2>
          <p className="text-xs text-muted-foreground">Kategori dan kode klasifikasi aktif</p>
        </div>
        <Button variant="ghost" size="sm" asChild className="text-xs text-primary hover:text-primary/80">
          <Link href={viewAllHref} className="flex items-center gap-1">
            Kelola
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </Button>
      </div>

      {categories.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 text-muted-foreground gap-2">
          <FolderTree className="w-8 h-8 opacity-30" />
          <p className="text-xs">Belum ada kategori aktif.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/admin/documents?category=${encodeURIComponent(cat.name)}`}
              className="flex items-center justify-between p-2.5 rounded-xl border border-border/60 hover:border-primary/40 hover:bg-secondary/40 transition-all text-xs group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-6 rounded bg-primary/10 text-primary font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                  {cat.code}
                </span>
                <span className="font-medium text-foreground truncate group-hover:text-primary transition-colors">
                  {cat.name}
                </span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
            </Link>
          ))}
        </div>
      )}
    </Card>
  )
}

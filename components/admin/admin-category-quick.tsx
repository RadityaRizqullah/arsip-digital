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
    <Card className="p-4 rounded-md border border-border bg-card shadow-2xs">
      <div className="flex items-center justify-between mb-3 pb-3 border-b border-border/60">
        <div>
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-primary" />
            Klasifikasi Arsip
          </h2>
          <p className="text-xs text-muted-foreground">Kategori dan kode klasifikasi aktif</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          asChild
          className="group h-8 text-xs font-medium text-muted-foreground hover:bg-transparent hover:text-primary transition-colors duration-200"
        >
          <Link href={viewAllHref} className="flex items-center gap-1">
            Kelola
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </Button>
      </div>

      {categories.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 text-muted-foreground gap-2">
          <FolderTree className="w-8 h-8 opacity-25" />
          <p className="text-xs">Belum ada kategori aktif.</p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/admin/documents?category=${encodeURIComponent(cat.name)}`}
              className="flex items-center justify-between p-2 rounded-md border border-border hover:border-slate-300 dark:hover:border-slate-700 hover:bg-muted/40 transition-colors text-xs group"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-5 rounded bg-primary/10 text-primary font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                  {cat.code}
                </span>
                <span className="font-medium text-foreground truncate group-hover:text-primary transition-colors">
                  {cat.name}
                </span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-muted-foreground opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
            </Link>
          ))}
        </div>
      )}
    </Card>
  )
}

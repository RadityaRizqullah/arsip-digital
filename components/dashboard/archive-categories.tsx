"use client"

import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ARCHIVE_CATEGORIES } from "@/lib/mock-data"
import { ArrowRight, FolderOpen, FileText, ChevronRight } from "lucide-react"
import Link from "next/link"

export function ArchiveCategories() {
  return (
    <Card
      className="p-5 rounded-2xl border border-border/80 shadow-sm hover:shadow-md transition-all duration-300 animate-slide-in-up"
      style={{ animationDelay: "300ms" }}
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base md:text-lg font-bold text-foreground">Kategori Dokumen</h2>
          <p className="text-xs text-muted-foreground">Struktur klasifikasi arsip pelayanan kelurahan</p>
        </div>
        <Button variant="ghost" size="sm" asChild className="text-xs text-primary hover:text-primary/80">
          <Link href="/documents" className="flex items-center gap-1">
            Lihat Semua
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {ARCHIVE_CATEGORIES.map((category) => (
          <Link
            key={category.id}
            href={`/documents?category=${encodeURIComponent(category.name)}`}
            className="group p-3.5 rounded-xl border border-border/70 hover:border-primary/40 bg-card hover:bg-secondary/50 transition-all duration-300 hover:shadow-sm"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-xl ${category.bgColor} ${category.iconColor} flex items-center justify-center font-bold text-xs transition-transform group-hover:scale-110`}
                >
                  {category.code}
                </div>
                <div>
                  <h3 className="font-semibold text-xs text-foreground group-hover:text-primary transition-colors line-clamp-1">
                    {category.name}
                  </h3>
                  <p className="text-[11px] text-muted-foreground">{category.count} Berkas</p>
                </div>
              </div>
              <span className="text-[10px] font-medium text-emerald-600 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                {category.growth}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </Card>
  )
}

"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ArrowRight, Loader2 } from "lucide-react"
import Link from "next/link"

interface DbCategory {
  id: string
  code: string
  name: string
  description: string
}

const CATEGORY_COLORS: Record<string, { bg: string; text: string }> = {
  SM:   { bg: "bg-emerald-500/10", text: "text-emerald-600" },
  SK:   { bg: "bg-blue-500/10",    text: "text-blue-600" },
  SKD:  { bg: "bg-teal-500/10",    text: "text-teal-600" },
  SKTM: { bg: "bg-amber-500/10",   text: "text-amber-600" },
  SKU:  { bg: "bg-indigo-500/10",  text: "text-indigo-600" },
  LTC:  { bg: "bg-purple-500/10",  text: "text-purple-600" },
  SKK:  { bg: "bg-cyan-500/10",    text: "text-cyan-600" },
  SPN:  { bg: "bg-rose-500/10",    text: "text-rose-600" },
  SKAW: { bg: "bg-orange-500/10",  text: "text-orange-600" },
}

function categoryColor(code: string) {
  return CATEGORY_COLORS[code] ?? { bg: "bg-muted", text: "text-muted-foreground" }
}

export function ArchiveCategories() {
  const [categories, setCategories] = useState<DbCategory[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => { if (d.success) setCategories(d.categories) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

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

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </div>
      ) : categories.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-6">Belum ada kategori terdaftar.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {categories.map((category) => {
            const colors = categoryColor(category.code)
            return (
              <Link
                key={category.id}
                href={`/documents?category=${encodeURIComponent(category.name)}`}
                className="group p-3.5 rounded-xl border border-border/70 hover:border-primary/40 bg-card hover:bg-secondary/50 transition-all duration-300 hover:shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl ${colors.bg} ${colors.text} flex items-center justify-center font-bold text-xs transition-transform group-hover:scale-110 shrink-0`}
                  >
                    {category.code}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-xs text-foreground group-hover:text-primary transition-colors line-clamp-1">
                      {category.name}
                    </h3>
                    <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">{category.description || category.code}</p>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </Card>
  )
}

"use client"

import { FileText } from "lucide-react"
import { Card } from "@/components/ui/card"
import Link from "next/link"

interface TotalDocumentsCardProps {
  total: number
  viewAllHref?: string
}

export function TotalDocumentsCard({ total, viewAllHref = "/documents" }: TotalDocumentsCardProps) {
  return (
    <Link href={viewAllHref} className="block group">
      <Card className="p-5 rounded-2xl border border-border/80 shadow-sm hover:shadow-md transition-all duration-300 animate-slide-in-up bg-primary text-primary-foreground cursor-pointer">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-primary-foreground/70 mb-1">Total Arsip Digital</p>
            <p className="text-4xl font-extrabold tracking-tight">
              {total.toLocaleString("id-ID")}
            </p>
            <p className="text-xs text-primary-foreground/60 mt-1">Dokumen tersimpan aman</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center group-hover:scale-110 transition-transform">
            <FileText className="w-5 h-5 text-primary-foreground" />
          </div>
        </div>
        <p className="mt-4 text-[11px] text-primary-foreground/70 group-hover:text-primary-foreground transition-colors">
          Klik untuk melihat semua dokumen →
        </p>
      </Card>
    </Link>
  )
}

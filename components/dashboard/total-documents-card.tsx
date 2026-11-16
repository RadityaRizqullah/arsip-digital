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
      <Card className="p-5 border border-border/80 shadow-2xs hover:border-primary/50 transition-colors bg-card text-card-foreground">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1">Total Arsip Digital</p>
            <p className="text-3xl font-bold font-mono tracking-tight text-foreground">
              {total.toLocaleString("id-ID")}
            </p>
            <p className="text-xs text-muted-foreground mt-1">Dokumen tersimpan aman</p>
          </div>
          <div className="w-9 h-9 rounded-md bg-primary/10 flex items-center justify-center text-primary">
            <FileText className="w-5 h-5" />
          </div>
        </div>
        <p className="mt-4 text-[11px] text-muted-foreground group-hover:text-primary transition-colors">
          Klik untuk melihat semua dokumen →
        </p>
      </Card>
    </Link>
  )
}

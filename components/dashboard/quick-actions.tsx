"use client"

import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { UploadCloud, Sparkles, FolderSearch, FileText, CheckCircle2, ShieldAlert } from "lucide-react"
import Link from "next/link"

export function QuickActions() {
  return (
    <Card
      className="p-5 rounded-2xl border border-border/80 shadow-sm bg-gradient-to-br from-card via-card to-primary/5 animate-slide-in-up"
      style={{ animationDelay: "650ms" }}
    >
      <div className="mb-4">
        <h2 className="text-base md:text-lg font-bold text-foreground">Aksi Cepat</h2>
        <p className="text-xs text-muted-foreground">Pintasan operasi arsip dan pelayanan</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <Button
          asChild
          className="h-auto p-3.5 flex items-center justify-start gap-3 bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl transition-all duration-300 shadow-md hover:shadow-lg hover:shadow-primary/20 hover:scale-[1.02]"
        >
          <Link href="/upload">
            <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
              <UploadCloud className="w-4 h-4" />
            </div>
            <div className="text-left">
              <div className="text-xs font-bold leading-tight">Unggah Berkas Baru</div>
              <div className="text-[10px] opacity-80 font-normal">Auto OCR & Metadata</div>
            </div>
          </Link>
        </Button>

        <Button
          asChild
          variant="outline"
          className="h-auto p-3.5 flex items-center justify-start gap-3 rounded-xl border-border bg-card hover:bg-secondary transition-all duration-300 hover:scale-[1.02]"
        >
          <Link href="/search">
            <div className="w-8 h-8 rounded-lg bg-accent/15 text-accent flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="text-left">
              <div className="text-xs font-bold leading-tight text-foreground">Pencarian Cerdas AI</div>
              <div className="text-[10px] text-muted-foreground font-normal">Cari bahasa natural</div>
            </div>
          </Link>
        </Button>

        <Button
          asChild
          variant="outline"
          className="h-auto p-3.5 flex items-center justify-start gap-3 rounded-xl border-border bg-card hover:bg-secondary transition-all duration-300 hover:scale-[1.02]"
        >
          <Link href="/documents?filter=review">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div className="text-left">
              <div className="text-xs font-bold leading-tight text-foreground">Antrean Review (27)</div>
              <div className="text-[10px] text-muted-foreground font-normal">Validasi dokumen OCR</div>
            </div>
          </Link>
        </Button>

        <Button
          asChild
          variant="outline"
          className="h-auto p-3.5 flex items-center justify-start gap-3 rounded-xl border-border bg-card hover:bg-secondary transition-all duration-300 hover:scale-[1.02]"
        >
          <Link href="/my-documents">
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="text-left">
              <div className="text-xs font-bold leading-tight text-foreground">Dokumen Saya</div>
              <div className="text-[10px] text-muted-foreground font-normal">8 Berkas dalam proses</div>
            </div>
          </Link>
        </Button>
      </div>
    </Card>
  )
}

import { Sidebar } from "@/components/dashboard/sidebar"
import { Header } from "@/components/dashboard/header"
import { AiSearchContent } from "@/components/search/ai-search-content"
import { Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"

export default function SearchPage() {
  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <Header
          title="Pencarian Cerdas AI"
          description="Temukan arsip menggunakan pencarian semantik dan ekstraksi teks OCR."
        />

        <div className="mt-4 md:mt-5">
          <Suspense fallback={<div className="space-y-4"><Skeleton className="h-48 w-full rounded-2xl" /><Skeleton className="h-32 w-full rounded-2xl" /></div>}>
            <AiSearchContent />
          </Suspense>
        </div>
      </main>
    </div>
  )
}

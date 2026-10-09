import { Sidebar } from "@/components/dashboard/sidebar"
import { Header } from "@/components/dashboard/header"
import { MyDocumentsContent } from "@/components/my-documents/my-documents-content"
import { Button } from "@/components/ui/button"
import { UploadCloud } from "lucide-react"
import Link from "next/link"

export default function MyDocumentsPage() {
  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <Header
          title="Dokumen Saya"
          description="Pantau status berkas yang telah Anda unggah, proses OCR, dan antrean review."
          actions={
            <Button
              asChild
              className="w-full sm:w-auto h-9 text-xs sm:text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-all duration-300 rounded-xl gap-1.5"
            >
              <Link href="/upload">
                <UploadCloud className="w-4 h-4" />
                Unggah Dokumen Baru
              </Link>
            </Button>
          }
        />

        <div className="mt-4 md:mt-5">
          <MyDocumentsContent />
        </div>
      </main>
    </div>
  )
}

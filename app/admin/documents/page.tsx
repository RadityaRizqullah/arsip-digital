import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { AdminHeader } from "@/components/admin/admin-header"
import { DocumentsContent } from "@/components/documents/documents-content"
import { Button } from "@/components/ui/button"
import { UploadCloud, Sparkles } from "lucide-react"
import Link from "next/link"

export default function AdminDocumentsPage() {
  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <AdminSidebar />
      </div>
      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <AdminHeader
          title="Daftar Arsip Dokumen"
          description="Akses seluruh berkas persuratan, buku register, dan dokumen kelurahan."
          actions={
            <>
              <Button asChild className="w-full sm:w-auto h-9 text-xs sm:text-sm rounded-xl gap-1.5">
                <Link href="/admin/upload">
                  <UploadCloud className="w-4 h-4" />
                  Unggah Dokumen
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full sm:w-auto h-9 text-xs sm:text-sm rounded-xl gap-1.5">
                <Link href="/search">
                  <Sparkles className="w-4 h-4" />
                  Pencarian AI
                </Link>
              </Button>
            </>
          }
        />
        <div className="mt-4 md:mt-5">
          <DocumentsContent isAdmin={true} />
        </div>
      </main>
    </div>
  )
}

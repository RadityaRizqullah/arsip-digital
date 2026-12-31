import { redirect } from "next/navigation"
import Link from "next/link"
import { UploadCloud, Sparkles } from "lucide-react"
import { currentUser } from "@/lib/auth"
import { isAdminRole } from "@/lib/role-navigation"
import { Sidebar } from "@/components/dashboard/sidebar"
import { Header } from "@/components/dashboard/header"
import { DocumentsContent } from "@/components/documents/documents-content"
import { Button } from "@/components/ui/button"

export default async function DocumentsPage() {
  const user = await currentUser()
  if (!user) redirect("/login")

  const isAdmin = isAdminRole(user.role)

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <Header
          title="Daftar Arsip Dokumen"
          description="Akses seluruh berkas persuratan, buku register, dan dokumen kelurahan."
          badgeText={isAdmin ? "Admin" : undefined}
          actions={
            <>
              <Button
                asChild
                className="w-full sm:w-auto h-9 text-xs sm:text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-all duration-300 hover:shadow-lg hover:shadow-primary/30 rounded-xl gap-1.5"
              >
                <Link href="/upload">
                  <UploadCloud className="w-4 h-4" />
                  Unggah Dokumen
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="w-full sm:w-auto h-9 text-xs sm:text-sm bg-card transition-all duration-300 rounded-xl gap-1.5 border-border"
              >
                <Link href="/search">
                  <Sparkles className="w-4 h-4 text-primary" />
                  Pencarian AI
                </Link>
              </Button>
            </>
          }
        />

        <div className="mt-4 md:mt-5">
          <DocumentsContent isAdmin={isAdmin} />
        </div>
      </main>
    </div>
  )
}

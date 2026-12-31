import { Sidebar } from "@/components/dashboard/sidebar"
import { Header } from "@/components/dashboard/header"
import { DocumentDetailContent } from "@/components/documents/document-detail-content"
import prisma from "@/lib/db"
import { currentUser } from "@/lib/auth"
import { canViewDocument } from "@/lib/document-access"
import { notFound, redirect } from "next/navigation"
import type { ArchiveDocument } from "@/lib/document-types"

interface DocumentDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function DocumentDetailPage({ params }: DocumentDetailPageProps) {
  const user = await currentUser()
  if (!user) redirect("/login")

  const { id } = await params
  const doc = await prisma.document.findUnique({ where: { id }, omit: { ocrFullText: true, thumbnailPath: true } })
  if (!doc || !canViewDocument(user, doc)) notFound()

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block"><Sidebar /></div>
      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <Header title={doc.title} description={`Nomor Surat: ${doc.documentNumber || "-"} • Kategori: ${doc.category}`} />
        <div className="mt-4 md:mt-5"><DocumentDetailContent document={doc as unknown as ArchiveDocument} /></div>
      </main>
    </div>
  )
}

import { Sidebar } from "@/components/dashboard/sidebar"
import { Header } from "@/components/dashboard/header"
import { DocumentDetailContent } from "@/components/documents/document-detail-content"
import { MOCK_DOCUMENTS } from "@/lib/mock-data"
import { notFound } from "next/navigation"

interface DocumentDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function DocumentDetailPage({ params }: DocumentDetailPageProps) {
  const resolvedParams = await params
  const doc = MOCK_DOCUMENTS.find((d) => d.id.toLowerCase() === resolvedParams.id.toLowerCase()) || MOCK_DOCUMENTS[0]

  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <Header
          title={doc.title}
          description={`Nomor Surat: ${doc.documentNumber} • Kategori: ${doc.category}`}
        />

        <div className="mt-4 md:mt-5">
          <DocumentDetailContent document={doc} />
        </div>
      </main>
    </div>
  )
}

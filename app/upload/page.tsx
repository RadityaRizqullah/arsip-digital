import { Sidebar } from "@/components/dashboard/sidebar"
import { Header } from "@/components/dashboard/header"
import { UploadWorkflow } from "@/components/upload/upload-workflow"

export default function UploadPage() {
  return (
    <div className="flex min-h-screen bg-background w-full">
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      <main className="flex-1 w-full min-w-0 p-3 md:p-4 lg:p-6 lg:ml-64">
        <Header
          title="Unggah Dokumen & OCR Cerdas"
          description="Alur otomatisasi: Upload → OCR → Ekstraksi AI → Review Metadata → Arsip Digital."
        />

        <div className="mt-4 md:mt-5">
          <UploadWorkflow />
        </div>
      </main>
    </div>
  )
}

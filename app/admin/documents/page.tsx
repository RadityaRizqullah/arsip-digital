import { redirect } from "next/navigation"
import { LEGACY_ADMIN_REDIRECTS } from "@/lib/role-navigation"

export default function AdminDocumentsPage() {
  redirect(LEGACY_ADMIN_REDIRECTS["/admin/documents"])
}

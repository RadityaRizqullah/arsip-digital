import { redirect } from "next/navigation"
import { LEGACY_ADMIN_REDIRECTS } from "@/lib/role-navigation"

export default function AdminSettingsPage() {
  redirect(LEGACY_ADMIN_REDIRECTS["/admin/settings"])
}

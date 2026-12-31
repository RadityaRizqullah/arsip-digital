import { redirect } from "next/navigation"
import { LEGACY_ADMIN_REDIRECTS } from "@/lib/role-navigation"

export default function AdminDashboardPage() {
  redirect(LEGACY_ADMIN_REDIRECTS["/admin"])
}

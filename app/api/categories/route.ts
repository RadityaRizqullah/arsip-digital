import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/db"
import { apiError, audit, requireUser } from "@/lib/auth"
import { ACTIVE_DOCUMENT } from "@/lib/document-access"

export async function GET() {
  try {
    await requireUser()
    const categories = await prisma.category.findMany({
      orderBy: { name: "asc" },
      include: { classificationCodes: { orderBy: { code: "asc" } } },
    })
    const documentCounts = await prisma.document.groupBy({
      by: ["category"], where: ACTIVE_DOCUMENT, _count: { _all: true },
    })
    // Build a lowercase map so the lookup is case-insensitive. Documents may
    // have been stored with slightly different casing than the category name.
    const counts = new Map(documentCounts.map(({ category, _count }) => [category.toLowerCase(), _count._all]))
    return NextResponse.json({ success: true, categories: categories.map((category) => ({ ...category, documentCount: counts.get(category.name.toLowerCase()) ?? 0 })) })
  } catch (error) {
    return apiError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(["admin"])
    const body = await req.json()
    if (!body.name?.trim()) return NextResponse.json({ success: false, error: "Nama kategori wajib diisi." }, { status: 400 })
    
    // Create category (no default classification code)
    const category = await prisma.category.create({
      data: {
        code: body.code?.trim() || "0",
        name: body.name.trim(),
        description: body.description ?? "",
        active: body.active ?? true,
      },
      include: { classificationCodes: true }
    })
    
    await audit(user, "edit", "Menambahkan Kategori", category.name, "Kategori baru dibuat dengan kode klasifikasi default", req)
    return NextResponse.json({ success: true, category }, { status: 201 })
  } catch (error) {
    return apiError(error)
  }
}

import { useCallback, useEffect, useRef, useState } from "react"
import type { ArchiveDocument } from "@/lib/document-types"

const PAGE_SIZE = 50
const EXPORT_PAGE_SIZE = 200

type Page = { documents: ArchiveDocument[]; total: number; years: number[] }

async function fetchPage(query: string, offset: number, limit: number): Promise<Page> {
  const res = await fetch(`/api/documents?${query}&offset=${offset}&limit=${limit}`)
  if (!(res.headers.get("content-type") ?? "").includes("application/json")) throw new Error("Gagal memuat dokumen")
  const data = await res.json()
  if (!res.ok || !data.success) throw new Error(data.error ?? "Gagal memuat dokumen")
  return data
}

/** The Archive as filtered and sorted by the server, loaded page by page. */
export function useDocumentList({ search, ...filters }: { search: string } & Record<string, string>) {
  const [documents, setDocuments] = useState<ArchiveDocument[]>([])
  const [total, setTotal] = useState(0)
  const [years, setYears] = useState<number[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState(search)

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(search), 400)
    return () => clearTimeout(timeout)
  }, [search])

  const query = new URLSearchParams(
    Object.entries({ ...filters, search: debouncedSearch }).filter(([, value]) => value && value !== "all")
  ).toString()

  // Answers to an older query must not replace the current list.
  const latest = useRef(0)

  const reload = useCallback(async () => {
    const request = ++latest.current
    setLoading(true)
    setLoadingMore(false)
    setError("")
    try {
      const page = await fetchPage(query, 0, PAGE_SIZE)
      if (request !== latest.current) return
      setDocuments(page.documents)
      setTotal(page.total)
      setYears(page.years)
    } catch (err) {
      if (request === latest.current) setError(err instanceof Error ? err.message : "Gagal memuat dokumen")
    } finally {
      if (request === latest.current) setLoading(false)
    }
  }, [query])

  useEffect(() => { void reload() }, [reload])

  const loadMore = async () => {
    const request = latest.current
    setLoadingMore(true)
    setError("")
    try {
      const page = await fetchPage(query, documents.length, PAGE_SIZE)
      if (request !== latest.current) return
      setDocuments((prev) => {
        const seen = new Set(prev.map((d) => d.id))
        return [...prev, ...page.documents.filter((d) => !seen.has(d.id))]
      })
      setTotal(page.total)
    } catch (err) {
      if (request === latest.current) setError(err instanceof Error ? err.message : "Gagal memuat dokumen")
    } finally {
      if (request === latest.current) setLoadingMore(false)
    }
  }

  /** Every document that matches the current filters, for export. */
  const fetchAll = async (): Promise<ArchiveDocument[]> => {
    const all: ArchiveDocument[] = []
    for (;;) {
      const page = await fetchPage(query, all.length, EXPORT_PAGE_SIZE)
      all.push(...page.documents)
      if (page.documents.length === 0 || all.length >= page.total) return all
    }
  }

  const removeDocument = (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id))
    setTotal((prev) => Math.max(prev - 1, 0))
  }

  const updateDocument = (id: string, changes: Partial<ArchiveDocument>) =>
    setDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, ...changes } : d)))

  return {
    documents, total, years, loading, loadingMore, error,
    hasMore: documents.length < total,
    reload, loadMore, fetchAll, removeDocument, updateDocument,
  }
}

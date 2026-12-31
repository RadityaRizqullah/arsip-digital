/**
 * storage.ts — canonical path helpers for temp and permanent document storage.
 *
 * Structure:
 *   <cwd>/storage/temp/<jobId>/original.<ext>        ← during upload/OCR/review
 *   <cwd>/storage/documents/<docId>/original.<ext>   ← after user confirmation
 *   <cwd>/storage/trash/<docId>/original.<ext>       ← while deletion is pending
 *
 * All paths stored in the DB are relative to <cwd>/storage/, e.g.:
 *   "temp/abc-uuid/original.pdf"
 *   "documents/xyz-uuid/original.pdf"
 */

import fs from "fs"
import path from "path"
import { mimeTypeOf } from "@/lib/file-types"

export const STORAGE_ROOT = path.join(process.cwd(), "storage")
export const TEMP_ROOT = path.join(STORAGE_ROOT, "temp")
export const DOCS_ROOT = path.join(STORAGE_ROOT, "documents")
export const TRASH_ROOT = path.join(STORAGE_ROOT, "trash")

/** Ensure base directories exist (idempotent). */
export function ensureStorageDirs() {
  fs.mkdirSync(TEMP_ROOT, { recursive: true })
  fs.mkdirSync(DOCS_ROOT, { recursive: true })
  fs.mkdirSync(TRASH_ROOT, { recursive: true })
}

/** Absolute path of a temp job file given its relative storage path. */
export function absTempPath(jobId: string, ext: string): string {
  return path.join(TEMP_ROOT, jobId, `original${ext}`)
}

/** Absolute path of a permanent document file given its relative storage path. */
export function absDocsPath(docId: string, ext: string): string {
  return path.join(DOCS_ROOT, docId, `original${ext}`)
}

/** Relative storage path stored in DB for a temp file. */
export function relTempPath(jobId: string, ext: string): string {
  return `temp/${jobId}/original${ext}`
}

/** Relative storage path stored in DB for a permanent document file. */
export function relDocsPath(docId: string, ext: string): string {
  return `documents/${docId}/original${ext}`
}

/** Resolve a relative storage path to an absolute path. */
export function absFromRel(relPath: string): string {
  // Prevent path traversal
  const normalized = path.normalize(relPath).replace(/\\/g, "/")
  if (normalized.startsWith("..") || path.isAbsolute(normalized)) {
    throw new Error("Invalid storage path")
  }
  return path.join(STORAGE_ROOT, normalized)
}

/**
 * Resolve any path stored in the DB. Paths without a slash are legacy records
 * whose file sits directly in uploads/.
 */
export function resolveStoredPath(storedPath: string): string {
  return /[\\/]/.test(storedPath)
    ? absFromRel(storedPath)
    : path.join(process.cwd(), "uploads", storedPath)
}

/** URL that serves a path relative to storage/. */
export function storageUrl(relPath: string): string {
  return `/api/storage/${relPath.split("/").map(encodeURIComponent).join("/")}`
}

/**
 * Move a document's directory between storage/documents and storage/trash.
 * Returns false when there is nothing to move. Throws when the move fails.
 */
export function moveDocumentDir(docId: string, to: "trash" | "documents"): boolean {
  const [srcRoot, dstRoot] = to === "trash" ? [DOCS_ROOT, TRASH_ROOT] : [TRASH_ROOT, DOCS_ROOT]
  const src = path.join(srcRoot, docId)
  if (!fs.existsSync(src)) return false
  fs.mkdirSync(dstRoot, { recursive: true })
  fs.renameSync(src, path.join(dstRoot, docId))
  return true
}

/** Remove the uploaded file of an Upload Job. Best effort. */
export function removeUploadJobFile(filePath: string) {
  try {
    const abs = resolveStoredPath(filePath)
    // Job files live alone in storage/temp/<jobId>/; legacy ones share uploads/.
    if (path.dirname(path.dirname(abs)) === TEMP_ROOT) rmDir(path.dirname(abs))
    else if (!/[\\/]/.test(filePath)) fs.rmSync(abs, { force: true })
  } catch (err) {
    console.warn("[storage] Could not remove upload job file:", err)
  }
}

function ignoreMissing(err: NodeJS.ErrnoException) {
  if (err.code !== "ENOENT") throw err
}

async function dirSize(dir: string): Promise<number> {
  // Files can be moved or deleted while we count.
  const entries = (await fs.promises.readdir(dir, { withFileTypes: true }).catch(ignoreMissing)) ?? []
  const sizes = await Promise.all(
    entries.map(async (entry) => {
      const abs = path.join(dir, entry.name)
      return entry.isDirectory() ? dirSize(abs) : (await fs.promises.stat(abs).catch(ignoreMissing))?.size ?? 0
    })
  )
  return sizes.reduce((sum, size) => sum + size, 0)
}

/**
 * Bytes taken by documents, trash and unfinished uploads. AI models in storage/models do not count.
 * shortcut: reads every file size on each call, keep a running total once the Archive passes ~100k files.
 */
export async function storageUsedBytes(): Promise<number> {
  const roots = [DOCS_ROOT, TRASH_ROOT, TEMP_ROOT, path.join(process.cwd(), "uploads")]
  const sizes = await Promise.all(roots.map(dirSize))
  return sizes.reduce((sum, size) => sum + size, 0)
}

/** Extension from a filename, including the dot, lowercase. */
export function extOf(filename: string): string {
  return path.extname(filename).toLowerCase()
}

/**
 * Safely delete a directory and its contents.
 * Swallows errors — deletion is best-effort.
 */
export function rmDir(dir: string) {
  try {
    fs.rmSync(dir, { recursive: true, force: true })
  } catch {}
}

/**
 * Move a file from src to dst, creating the destination directory if needed.
 * Attempts fs.renameSync first (fast, same-volume); falls back to copy+delete.
 * Throws on failure.
 */
export function moveFile(src: string, dst: string) {
  fs.mkdirSync(path.dirname(dst), { recursive: true })
  try {
    fs.renameSync(src, dst)
  } catch {
    // Cross-device or locked — copy then delete
    fs.copyFileSync(src, dst)
    fs.unlinkSync(src)
  }
}

/**
 * Permanently deletes the entire storage directory for a document:
 *   storage/documents/<docId>/
 * including all files and subdirectories (original file, thumbnails, etc.).
 * and the files of legacy records outside it. Fails when any file could not be removed.
 * Ensures no orphaned files or directories remain.
 */
export function deleteDocumentStorage(
  docId: string,
  storagePath?: string | null,
  thumbnailUrl?: string | null
): { success: boolean; error?: string } {
  try {
    if (!docId || docId.includes("..") || docId.includes("/") || docId.includes("\\")) {
      throw new Error("Invalid document ID")
    }

    // 1. Delete canonical document directory: storage/documents/<docId>/
    const docDir = path.join(DOCS_ROOT, docId)
    const resolvedDocDir = path.resolve(docDir)
    const resolvedDocsRoot = path.resolve(DOCS_ROOT)

    if (resolvedDocDir.startsWith(resolvedDocsRoot)) {
      if (fs.existsSync(resolvedDocDir)) {
        fs.rmSync(resolvedDocDir, { recursive: true, force: true })
        if (fs.existsSync(resolvedDocDir)) {
          throw new Error(`Failed to remove document directory: ${resolvedDocDir}`)
        }
      }
    }

    // 2. Also check and clean if in storage/trash/<docId>/
    const trashDir = path.join(TRASH_ROOT, docId)
    const resolvedTrashDir = path.resolve(trashDir)
    const resolvedTrashRoot = path.resolve(TRASH_ROOT)
    if (resolvedTrashDir.startsWith(resolvedTrashRoot)) {
      if (fs.existsSync(resolvedTrashDir)) {
        fs.rmSync(resolvedTrashDir, { recursive: true, force: true })
      }
    }

    // 3. Files outside those directories: legacy records keep the original and its thumbnail in uploads/
    const uploads = path.join(process.cwd(), "uploads")
    const others = storagePath ? [absFromRel(storagePath), path.join(uploads, storagePath)] : []
    const legacyThumbnail = thumbnailUrl?.match(/^\/api\/files\/([^/]+)$/)?.[1]
    if (legacyThumbnail) others.push(path.join(uploads, path.basename(decodeURIComponent(legacyThumbnail))))
    for (const file of others) fs.rmSync(file, { force: true })

    return { success: true }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error(`[storage] Permanent deletion failed for document ${docId}:`, message)
    return { success: false, error: message }
  }
}

/** HTTP response that shows a stored file in the browser. */
export function fileResponse(absPath: string): Response {
  return new Response(fs.readFileSync(absPath), {
    headers: {
      "Content-Type": mimeTypeOf(absPath),
      "Content-Disposition": `inline; filename="${path.basename(absPath)}"`,
      "Cache-Control": "private, max-age=3600",
    },
  })
}

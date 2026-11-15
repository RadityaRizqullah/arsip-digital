/**
 * storage.ts — canonical path helpers for temp and permanent document storage.
 *
 * Structure:
 *   <cwd>/storage/temp/<jobId>/original.<ext>        ← during upload/OCR/review
 *   <cwd>/storage/documents/<docId>/original.<ext>   ← after user confirmation
 *
 * All paths stored in the DB are relative to <cwd>/storage/, e.g.:
 *   "temp/abc-uuid/original.pdf"
 *   "documents/xyz-uuid/original.pdf"
 */

import fs from "fs"
import path from "path"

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
 * Also checks any legacy path in uploads/ or storage/ if given.
 * Ensures no orphaned files or directories remain.
 */
export function deleteDocumentStorage(
  docId: string,
  storagePath?: string | null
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

    // 3. Clean legacy uploads/ if storagePath was set
    if (storagePath) {
      try {
        const legacyPath = path.join(process.cwd(), "uploads", storagePath)
        if (fs.existsSync(legacyPath)) {
          fs.rmSync(legacyPath, { recursive: true, force: true })
        }
      } catch (legacyErr) {
        console.warn(`[storage] Could not clean legacy uploads file for ${docId}:`, legacyErr)
      }

      try {
        const storageAbs = absFromRel(storagePath)
        if (fs.existsSync(storageAbs) && !storageAbs.startsWith(resolvedDocDir)) {
          fs.rmSync(storageAbs, { recursive: true, force: true })
        }
      } catch {}
    }

    return { success: true }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error(`[storage] Permanent deletion failed for document ${docId}:`, message)
    return { success: false, error: message }
  }
}

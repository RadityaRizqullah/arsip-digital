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

/** Ensure base directories exist (idempotent). */
export function ensureStorageDirs() {
  fs.mkdirSync(TEMP_ROOT, { recursive: true })
  fs.mkdirSync(DOCS_ROOT, { recursive: true })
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

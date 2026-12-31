/** File types the archive accepts. Shared by the browser and the server. */
const FILE_TYPES: Record<string, { type: string; mime: string }> = {
  ".pdf": { type: "PDF", mime: "application/pdf" },
  ".jpg": { type: "JPG", mime: "image/jpeg" },
  ".jpeg": { type: "JPG", mime: "image/jpeg" },
  ".png": { type: "PNG", mime: "image/png" },
  ".docx": { type: "DOCX", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  ".doc": { type: "DOC", mime: "application/msword" },
  ".xlsx": { type: "XLSX", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  ".xls": { type: "XLS", mime: "application/vnd.ms-excel" },
  ".webp": { type: "WEBP", mime: "image/webp" },
  ".tiff": { type: "TIFF", mime: "image/tiff" },
  ".tif": { type: "TIFF", mime: "image/tiff" },
  ".bmp": { type: "BMP", mime: "image/bmp" },
}

export const MAX_UPLOAD_BYTES = 30 * 1024 * 1024

function extension(filename: string): string {
  const dot = filename.lastIndexOf(".")
  return dot === -1 ? "" : filename.slice(dot).toLowerCase()
}

export function isAcceptedFile(filename: string): boolean {
  return extension(filename) in FILE_TYPES
}

export function fileTypeOf(filename: string): string {
  return FILE_TYPES[extension(filename)]?.type ?? "PDF"
}

export function mimeTypeOf(filename: string): string {
  return FILE_TYPES[extension(filename)]?.mime ?? "application/octet-stream"
}

export function isImageFile(filename: string): boolean {
  return mimeTypeOf(filename).startsWith("image/")
}

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`
  const kb = Math.round(bytes / 1024)
  return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`
}

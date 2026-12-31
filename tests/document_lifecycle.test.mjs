// A Document from upload to deletion, through the real routes and database.
// OCR, AI and embedding providers are faked; files go to a temporary folder.
import "./register-ts-alias.mjs"
import { registerHooks } from "node:module"
import assert from "node:assert/strict"
import crypto from "node:crypto"
import http from "node:http"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import test, { after, before, beforeEach } from "node:test"

const nextHeadersStub = `
export async function cookies() {
  return { get: (name) => name === "earsip_session" && globalThis.__testSessionToken
    ? { name, value: globalThis.__testSessionToken } : undefined }
}
`
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/headers") {
      return { url: `data:text/javascript;base64,${Buffer.from(nextHeadersStub).toString("base64")}`, shortCircuit: true }
    }
    if (specifier === "next/server") return nextResolve("next/server.js", context)
    return nextResolve(specifier, context)
  },
})

const envPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "../.env")
for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const m = line.match(/^([^#=]+)=["']?(.+?)["']?\s*$/)
  if (m) process.env[m[1].trim()] = m[2].trim()
}
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL

const originalDir = process.cwd()
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "arsip-test-"))
process.chdir(tempDir) // storage/ is resolved from the working directory at import time

const { NextRequest } = await import("next/server.js")
const { default: prisma } = await import("@/lib/db")
const routes = {
  documents: await import("@/app/api/documents/route"),
  document: await import("@/app/api/documents/[id]/route"),
  verify: await import("@/app/api/documents/[id]/verify/route"),
  deleteRequest: await import("@/app/api/documents/[id]/delete-request/route"),
  approve: await import("@/app/api/admin/deletion-requests/[id]/approve/route"),
  reject: await import("@/app/api/admin/deletion-requests/[id]/reject/route"),
  restore: await import("@/app/api/admin/deletion-requests/[id]/restore/route"),
  embed: await import("@/app/api/documents/[id]/embed/route"),
  trash: await import("@/app/api/trash/route"),
  storage: await import("@/app/api/storage/[...path]/route"),
  storageUsage: await import("@/app/api/storage/route"),
  files: await import("@/app/api/files/[filename]/route"),
  search: await import("@/app/api/search/route"),
  aiSuggest: await import("@/app/api/ai-suggest/route"),
  aiConfig: await import("@/app/api/admin/ai-suggest/config/route"),
  settings: await import("@/app/api/settings/route"),
  jobs: await import("@/app/api/upload-jobs/route"),
  job: await import("@/app/api/upload-jobs/[id]/route"),
  process: await import("@/app/api/upload-jobs/[id]/process/route"),
  confirm: await import("@/app/api/upload-jobs/[id]/confirm/route"),
  scanSave: await import("@/app/api/scan/save/route"),
  cleanup: await import("@/app/api/upload-jobs/cleanup/route"),
}

const run = crypto.randomUUID().slice(0, 8)
const category = `Uji ${run}`
const NIK = "3174000000000001"
const OCR_TEXT = `Surat keterangan ${run} atas nama warga, NIK ${NIK}. ${"isi ".repeat(200)}`
const SETTINGS = ["semantic_search_enabled", "ai_suggest_enabled", "embedding_provider", "embedding_base_url", "embedding_model", "embedding_dimensions", "ai_suggest_base_url", "ai_suggest_api_key", "ai_suggest_model", "storage_limit_gb"]

const users = {}
let savedSettings = []
let providers
let ocrCalls = 0
let ocrFails = false
let duringEmbedding = null
const llmRequests = []

const setting = (key, value) =>
  prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } })
const as = (name) => { globalThis.__testSessionToken = name ? users[name].token : "forged-cookie" }

async function call(handler, { method = "GET", url = "/", params = {}, body, form } = {}) {
  const res = await handler(
    new NextRequest(`http://localhost${url}`, {
      method,
      body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
      headers: form ? undefined : { "Content-Type": "application/json" },
    }),
    { params: Promise.resolve(params) }
  )
  const isJson = res.headers.get("content-type")?.includes("json")
  return { status: res.status, body: isJson ? await res.json() : await res.text() }
}

async function until(check) {
  for (let i = 0; i < 100; i++) {
    const value = await check()
    if (value) return value
    await new Promise((r) => setTimeout(r, 50))
  }
  throw new Error("timed out")
}

async function upload(name = "surat.pdf", content = "%PDF isi") {
  const form = new FormData()
  form.append("file", new File([content], name))
  return call(routes.jobs.POST, { method: "POST", form })
}

async function processed(jobId) {
  const res = await call(routes.process.POST, { method: "POST", params: { id: jobId } })
  assert.equal(res.status, 200)
  return until(async () => {
    const job = await prisma.documentUploadJob.findUnique({ where: { id: jobId } })
    return ["awaiting_review", "failed"].includes(job.status) && job
  })
}

const metadata = (title) => ({ title: `${title} ${run}`, category, year: "2024", date: "12 Januari 2024", applicantNik: NIK, tags: "a, b" })
const confirm = (jobId, title) =>
  call(routes.confirm.POST, { method: "POST", params: { id: jobId }, body: metadata(title) })

async function archived(title, name) {
  const { body } = await upload(name)
  await processed(body.jobId)
  const res = await confirm(body.jobId, title)
  assert.equal(res.status, 200, JSON.stringify(res.body))
  return { id: res.body.id, jobId: body.jobId }
}

const findDoc = (id) => prisma.document.findUnique({ where: { id } })
const stored = (root, id) => fs.existsSync(path.join(tempDir, "storage", root, id))
const requestDeletion = (id, reason = "duplikat") =>
  call(routes.deleteRequest.POST, { method: "POST", params: { id }, body: { reason } })
const act = (action, id) => call(routes[action].POST, { method: "POST", params: { id }, body: {} })

before(async () => {
  providers = http.createServer(async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const json = (data, status = 200) => {
      res.writeHead(status, { "Content-Type": "application/json" })
      res.end(JSON.stringify(data))
    }
    if (req.url === "/extract") {
      ocrCalls++
      if (ocrFails) return json({ error: "mati" }, 500)
      return json({ success: true, text: OCR_TEXT, ocr_engine: "paddleocr", avg_confidence: 0.87 })
    }
    if (req.url === "/thumbnail") return json({ success: true, thumbnail_b64: Buffer.from("jpeg").toString("base64") })
    if (req.url === "/scan/crop/s1") return json({ cropped_image_b64: Buffer.from("png").toString("base64"), filename: "foto.jpg" })
    if (req.url === "/v1/embeddings") {
      const interrupt = duringEmbedding
      duringEmbedding = null
      await interrupt?.()
      const vector = new Array(768).fill(0)
      vector[0] = 1
      return json({ data: [{ embedding: vector }] })
    }
    if (req.url.endsWith("/chat/completions")) {
      llmRequests.push({ url: req.url, auth: req.headers.authorization, body: JSON.parse(Buffer.concat(chunks)) })
      if (req.headers.authorization === "Bearer wrong") return json({ error: { message: "Invalid API key" } }, 401)
      return json({ choices: [{ message: { content: JSON.stringify({ title: "Judul dari AI", year: "2023" }) } }] })
    }
    json({}, 404)
  })
  await new Promise((r) => providers.listen(0, "127.0.0.1", r))
  const base = `http://127.0.0.1:${providers.address().port}`
  process.env.OCR_SERVICE_URL = base
  process.env.AI_API_BASE_URL = `${base}/v1`
  process.env.AI_API_KEY = "test"

  savedSettings = await prisma.setting.findMany({ where: { key: { in: SETTINGS } } })
  await prisma.setting.deleteMany({ where: { key: { startsWith: "ai_suggest_", not: "ai_suggest_enabled" } } })
  await setting("embedding_provider", "openai_compatible")
  await setting("embedding_base_url", `${base}/v1`)
  await setting("embedding_model", "test-768")
  await setting("embedding_dimensions", "768")

  // Both staff members share a display name: ownership must not depend on it.
  for (const [key, role] of [["admin", "admin"], ["owner", "asn"], ["other", "asn"]]) {
    const token = crypto.randomUUID()
    const user = await prisma.user.create({
      data: {
        name: role === "admin" ? `Admin ${run}` : `Pegawai ${run}`,
        identifier: `${key}-${run}`,
        passwordHash: "x",
        role,
        sessions: { create: { token, expiresAt: new Date(Date.now() + 3600_000) } },
      },
    })
    users[key] = { id: user.id, token }
  }
})

beforeEach(async () => {
  as("owner")
  ocrFails = false
  await setting("semantic_search_enabled", "true")
  await setting("ai_suggest_enabled", "true")
  await setting("storage_limit_gb", "10")
})

after(async () => {
  const ids = Object.values(users).map((u) => u.id)
  await prisma.document.deleteMany({ where: { category } })
  await prisma.documentUploadJob.deleteMany({ where: { userId: { in: ids } } })
  await prisma.auditLog.deleteMany({ where: { userId: { in: ids } } })
  await prisma.user.deleteMany({ where: { id: { in: ids } } })
  await prisma.setting.deleteMany({ where: { key: { in: SETTINGS } } })
  await prisma.setting.createMany({ data: savedSettings })
  await prisma.$disconnect()
  providers.close()
  process.chdir(originalDir)
  fs.rmSync(tempDir, { recursive: true, force: true })
})

test("a forged session cookie opens nothing", async () => {
  const { id } = await archived("Rahasia")
  as(null)
  const calls = {
    list: call(routes.documents.GET),
    detail: call(routes.document.GET, { params: { id } }),
    file: call(routes.storage.GET, { params: { path: ["documents", id, "original.pdf"] } }),
    legacyFile: call(routes.files.GET, { params: { filename: "x.pdf" } }),
    search: call(routes.search.POST, { method: "POST", body: { query: "surat" } }),
    aiSuggest: call(routes.aiSuggest.POST, { method: "POST", body: { ocrText: OCR_TEXT } }),
    upload: upload(),
  }
  for (const [name, result] of Object.entries(calls)) assert.equal((await result).status, 401, name)
})

test("an admin can point AI Suggest at any OpenAI-compatible provider", async () => {
  const base = process.env.AI_API_BASE_URL
  const save = (body) => call(routes.aiConfig.PUT, { method: "PUT", body })
  const suggest = async () => {
    const res = await call(routes.aiSuggest.POST, { method: "POST", body: { ocrText: OCR_TEXT } })
    assert.equal(res.body.metadata?.title, "Judul dari AI", JSON.stringify(res.body))
    return llmRequests.at(-1)
  }

  assert.equal((await save({ baseUrl: base, model: "m" })).status, 403)
  assert.equal((await call(routes.aiConfig.GET)).status, 403)
  assert.equal((await suggest()).auth, "Bearer test", ".env applies until something is saved")

  as("admin")
  assert.equal((await save({ baseUrl: "ftp://x", model: "m" })).status, 400)
  assert.equal((await save({ baseUrl: base, model: " " })).status, 400)
  const rejected = await save({ baseUrl: `${base}/a`, model: "m", apiKey: "wrong" })
  assert.equal(rejected.status, 400)
  assert.match(rejected.body.error, /401.*Invalid API key/)
  assert.equal((await suggest()).auth, "Bearer test", "a failing provider is not saved")

  const saved = await save({ baseUrl: `${base}/a/chat/completions`, model: "custom", apiKey: "sk-secret-value-1234" })
  assert.equal(saved.status, 200, JSON.stringify(saved.body))
  assert.equal(saved.body.config.baseUrl, `${base}/a`)
  for (const res of [saved, await call(routes.aiConfig.GET), await call(routes.settings.GET)]) {
    assert(!JSON.stringify(res.body).includes("sk-secret-value-1234"))
  }
  const used = await suggest()
  assert.equal(used.url, "/v1/a/chat/completions")
  assert.equal(used.auth, "Bearer sk-secret-value-1234")
  assert.deepEqual(Object.keys(used.body).sort(), ["messages", "model", "stream"])
  assert.equal(used.body.model, "custom")

  await save({ baseUrl: `${base}/a`, model: "custom-2" })
  assert.equal((await suggest()).auth, "Bearer sk-secret-value-1234", "blank key keeps the saved one")
  await save({ baseUrl: `${base}/b`, model: "custom-2" })
  assert.equal((await suggest()).auth, undefined, "no key follows to another provider")

  await prisma.setting.deleteMany({ where: { key: { startsWith: "ai_suggest_", not: "ai_suggest_enabled" } } })
})

test("upload, OCR, draft and archival keep everything that was found or typed", async () => {
  const { body } = await upload("Surat Warga.pdf")
  const job = await processed(body.jobId)
  assert.equal(job.status, "awaiting_review")
  assert.equal(job.currentStep, 3)
  assert.equal(job.ocrEngine, "paddleocr")
  assert.equal(job.ocrConfidence, 0.87)
  assert.equal(job.suggestedMetadata.title, "Judul dari AI")

  const draft = await call(routes.job.PATCH, {
    method: "PATCH",
    params: { id: body.jobId },
    body: { currentStep: 4, finalMetadata: { title: "Ketikan saya", evil: "x", year: 5 }, status: "completed" },
  })
  assert.deepEqual(draft.body.job.finalMetadata, { title: "Ketikan saya" })
  assert.equal(draft.body.job.currentStep, 4)
  assert.equal(draft.body.job.status, "awaiting_review", "the browser cannot set the status")

  as("other")
  assert.equal((await call(routes.job.GET, { params: { id: body.jobId } })).status, 404)
  assert.equal((await confirm(body.jobId, "Curian")).status, 404)
  assert.equal((await call(routes.storage.GET, { params: { path: ["temp", body.jobId, "original.pdf"] } })).status, 404)

  as("owner")
  const incomplete = await call(routes.confirm.POST, { method: "POST", params: { id: body.jobId }, body: { title: "x" } })
  assert.equal(incomplete.status, 400)

  // Clicking twice must not archive twice.
  const [first, second] = await Promise.all([confirm(body.jobId, "Surat"), confirm(body.jobId, "Surat")])
  assert.equal(first.status, 200)
  assert.equal(first.body.id, second.body.id)
  assert.equal(await prisma.document.count({ where: { title: `Surat ${run}` } }), 1)

  const doc = await findDoc(first.body.id)
  assert.equal(doc.status, "archived")
  assert.equal(doc.version, "v1.0")
  assert.equal(doc.uploadedById, users.owner.id)
  assert.equal(doc.ocrConfidence, 0.87)
  assert.equal(doc.ocrFullText, OCR_TEXT)
  assert.equal(doc.ocrSnippet.length <= 500, true)
  assert.deepEqual(doc.tags, ["a", "b"])
  assert.equal(doc.embeddingSkipped, false)
  assert.equal(doc.embeddingModel, "test-768")
  assert.equal(stored("documents", doc.id), true)
  assert.equal(stored("temp", body.jobId), false)
  await until(async () => (await findDoc(doc.id)).thumbnailUrl)

  const late = await call(routes.job.PATCH, { method: "PATCH", params: { id: body.jobId }, body: { currentStep: 3 } })
  assert.equal(late.status, 409, "a late autosave cannot reopen an archived job")
})

test("a failed save leaves the upload ready for another try", async () => {
  const { body } = await upload()
  await processed(body.jobId)
  const failed = await confirm(body.jobId, "Rusak \u0000") // PostgreSQL rejects NUL
  assert.equal(failed.status, 500)
  assert.equal(stored("temp", body.jobId), true)
  assert.equal((await confirm(body.jobId, "Berhasil")).status, 200)
})

test("a failed OCR can be retried", async () => {
  ocrFails = true
  const { body } = await upload()
  const failed = await processed(body.jobId)
  assert.equal(failed.status, "failed")
  assert.match(failed.errorMessage, /OCR Error/)
  ocrFails = false
  assert.equal((await processed(body.jobId)).status, "awaiting_review")
})

test("a job interrupted by a server restart can be retried", async () => {
  const { body } = await upload()
  const age = (status, minutes) => prisma.$executeRaw`
    UPDATE document_upload_jobs SET status = ${status}, updated_at = (NOW() AT TIME ZONE 'UTC') - ${minutes} * INTERVAL '1 minute' WHERE id = ${body.jobId}`
  const status = async () => (await call(routes.job.GET, { params: { id: body.jobId } })).body.job.status
  await age("processing_ocr", 5)
  assert.equal(await status(), "processing_ocr", "still running")
  await age("processing_ocr", 11)
  assert.equal(await status(), "failed")
  assert.equal((await processed(body.jobId)).status, "awaiting_review")
})

test("OCR and embedding follow the feature toggles", async () => {
  await setting("semantic_search_enabled", "false")
  await setting("ai_suggest_enabled", "false")
  const before = ocrCalls
  const { body } = await upload()
  const job = await processed(body.jobId)
  assert.equal(ocrCalls, before, "nothing needs the text")
  assert.equal(job.currentStep, 4)
  const { body: saved } = await confirm(body.jobId, "Tanpa indeks")
  assert.equal((await findDoc(saved.id)).embeddingSkipped, true)
  assert.equal((await call(routes.search.POST, { method: "POST", body: { query: "surat" } })).status, 403)

  await setting("semantic_search_enabled", "true")
  const { body: next } = await upload()
  assert.equal((await processed(next.jobId)).currentStep, 4)
  assert.equal(ocrCalls, before + 1)
})

test("a camera scan becomes an Upload Job like any other", async () => {
  const scan = (sessionId) => call(routes.scanSave.POST, { method: "POST", body: { sessionId, corners: [] } })
  const { status, body } = await scan("s1")
  assert.equal(status, 200)
  assert.equal(body.fileType, "PNG")
  assert.equal(body.originalName, "foto.png")
  assert.equal((await processed(body.jobId)).status, "awaiting_review")
  assert.equal((await scan("tidak-ada")).status, 404)
})

test("uploads are checked, cancelled and cleaned up", async () => {
  assert.equal((await upload("virus.exe")).status, 400)

  const { body: cancelled } = await upload()
  assert.equal((await call(routes.job.DELETE, { method: "DELETE", params: { id: cancelled.jobId } })).status, 200)
  assert.equal(stored("temp", cancelled.jobId), false)

  const { body: old } = await upload()
  const { body: recent } = await upload()
  await prisma.$executeRaw`UPDATE document_upload_jobs SET status = 'processing_ocr', updated_at = NOW() - INTERVAL '8 days' WHERE id = ${old.jobId}`
  assert.equal((await call(routes.cleanup.POST, { method: "POST" })).status, 403)

  // Cleanup covers every user, and .env may name a database with real drafts in it.
  const realDrafts = await prisma.documentUploadJob.count({
    where: { userId: { not: users.owner.id }, status: { not: "completed" }, updatedAt: { lt: new Date(Date.now() - 6 * 86_400_000) } },
  })
  if (realDrafts > 0) return
  as("admin")
  assert.equal((await call(routes.cleanup.POST, { method: "POST" })).status, 200)
  assert.equal(stored("temp", old.jobId), false)
  assert.equal(stored("temp", recent.jobId), true)
})

test("only an Admin edits, and every real change raises the Version", async () => {
  const { id } = await archived("Asli")
  const edit = (body) => call(routes.document.PUT, { method: "PUT", params: { id }, body })

  assert.equal((await edit({ title: "Diubah" })).status, 403)
  assert.equal((await act("verify", id)).status, 403)

  as("admin")
  const edited = await edit({ title: `Diubah ${run}`, description: "", tags: "", storageLocation: "Rak 1", applicantNik: "999" })
  assert.equal(edited.status, 200)
  assert.equal(edited.body.document.version, "v2.0")
  assert.equal(edited.body.document.storageLocation, "Rak 1")
  assert.deepEqual(edited.body.document.tags, [])
  assert.equal((await edit({ title: `Diubah ${run}` })).body.document.version, "v2.0", "no change, no version")
  assert.equal((await edit({ title: " " })).status, 400)
  assert.equal((await edit({ year: "dua ribu" })).status, 400)

  const log = await prisma.auditLog.findFirst({ where: { userId: users.admin.id, actionType: "edit" }, orderBy: { createdAt: "desc" } })
  assert.match(log.details, /judul/)
  assert.equal(log.details.includes(NIK), false, "no NIK in the audit log")
})

test("a new record cannot point at someone else's file", async () => {
  const { id } = await archived("Korban")
  const res = await call(routes.documents.POST, {
    method: "POST",
    body: { ...metadata("Tanpa berkas"), storagePath: `documents/${id}/original.pdf`, fileUrl: `/api/storage/documents/${id}/original.pdf`, uploadedBy: "orang lain" },
  })
  assert.equal(res.status, 200)
  const doc = await findDoc(res.body.id)
  assert.equal(doc.storagePath, null)
  assert.equal(doc.fileUrl, null)
  assert.equal(doc.uploadedById, users.owner.id)
})

test("a pending document is hidden from others, then rejected back into the Archive", async () => {
  const { id } = await archived("Ditolak")
  const file = { params: { path: ["documents", id, "original.pdf"] } }

  assert.equal((await requestDeletion(id, "")).status, 400)
  as("other")
  assert.equal((await call(routes.storage.GET, file)).status, 200, "active documents are open to all staff")
  assert.equal((await requestDeletion(id)).status, 403, "same display name is not ownership")

  as("owner")
  const both = await Promise.all([requestDeletion(id), requestDeletion(id)])
  assert.deepEqual(both.map((r) => r.status).sort(), [201, 409])
  const { requestId } = both.find((r) => r.status === 201).body
  assert.equal(stored("trash", id), true)
  assert.equal(stored("documents", id), false)
  assert.equal((await call(routes.document.GET, { params: { id } })).status, 200)
  assert.equal((await call(routes.storage.GET, file)).status, 200, "the owner can still preview it")
  assert.equal((await act("approve", requestId)).status, 403)

  as("other")
  assert.equal((await call(routes.document.GET, { params: { id } })).status, 404)
  assert.equal((await call(routes.storage.GET, file)).status, 404)

  as("admin")
  // Something is in the way of the files: nothing may change.
  const blocker = path.join(tempDir, "storage", "documents", id)
  fs.mkdirSync(blocker)
  fs.writeFileSync(path.join(blocker, "x"), "")
  assert.equal((await act("reject", requestId)).status, 500)
  assert.equal((await findDoc(id)).deletionStatus, "pending_deletion")
  assert.equal((await prisma.documentDeletionRequest.findUnique({ where: { id: requestId } })).status, "pending")
  fs.rmSync(blocker, { recursive: true })

  assert.equal((await act("reject", requestId)).status, 200)
  const doc = await findDoc(id)
  assert.equal(doc.deletionStatus, "active")
  assert.equal(doc.deletedAt, null)
  assert.equal(stored("documents", id), true)
  assert.equal((await act("reject", requestId)).status, 400)
  assert.equal((await act("restore", id)).status, 400, "already active")
})

test("restoring from the trash closes the open request", async () => {
  const { id } = await archived("Dipulihkan")
  const { body } = await requestDeletion(id)
  as("admin")
  assert.equal((await call(routes.trash.PATCH, { method: "PATCH", body: { id } })).status, 200)
  assert.equal((await findDoc(id)).deletionStatus, "active")
  assert.equal((await prisma.documentDeletionRequest.findUnique({ where: { id: body.requestId } })).status, "rejected")
  as("owner")
  assert.equal((await requestDeletion(id)).status, 201, "a new request is possible")
})

test("an approved deletion destroys the content and keeps the proof", async () => {
  const { id, jobId } = await archived("Dimusnahkan")
  const { body } = await requestDeletion(id)
  as("admin")
  assert.equal((await act("approve", body.requestId)).status, 200)

  const doc = await findDoc(id)
  assert.equal(doc.deletionStatus, "deleted")
  for (const field of ["storagePath", "fileUrl", "thumbnailUrl", "ocrFullText", "ocrSnippet"]) assert.equal(doc[field], null, field)
  assert.equal(doc.applicantNik, "")
  assert.equal(doc.embeddingSkipped, true)
  assert.equal(stored("trash", id) || stored("documents", id), false)
  assert.equal(await prisma.documentUploadJob.findUnique({ where: { id: jobId } }), null, "the job held a copy of the text")
  const request = await prisma.documentDeletionRequest.findUnique({ where: { id: body.requestId } })
  assert.equal(request.status, "completed")
  assert.equal(request.approvedBy, users.admin.id)

  assert.equal((await act("restore", id)).status, 400)
  assert.equal((await call(routes.document.PUT, { method: "PUT", params: { id }, body: { title: "x" } })).status, 400)
  as("owner")
  assert.equal((await call(routes.document.GET, { params: { id } })).status, 404)
})

test("nobody can destroy a document without a Deletion Request", async () => {
  assert.equal(routes.document.DELETE, undefined)
  assert.equal(routes.trash.POST, undefined)
  const { id } = await archived("Tanpa permintaan")
  as("admin")
  assert.equal((await call(routes.trash.DELETE, { method: "DELETE", body: { id } })).status, 400)
  assert.equal((await findDoc(id)).deletionStatus, "active")
  assert.equal(stored("documents", id), true)
})

test("a document trashed without a request can be restored", async () => {
  const { id } = await archived("Karantina lama")
  await prisma.document.update({ where: { id }, data: { deletionStatus: "pending_deletion", deletedAt: new Date() } })
  as("admin")
  assert.equal((await call(routes.trash.PATCH, { method: "PATCH", body: { id } })).status, 200)
  assert.equal((await findDoc(id)).deletionStatus, "active")
})

test("a request whose file is already destroyed can only be approved", async () => {
  const { id } = await archived("Setengah musnah")
  const { body } = await requestDeletion(id)
  fs.rmSync(path.join(tempDir, "storage", "trash", id, "original.pdf"))
  as("admin")
  assert.equal((await act("reject", body.requestId)).status, 409)
  assert.equal((await act("restore", id)).status, 409)
  assert.equal((await findDoc(id)).deletionStatus, "pending_deletion")
  assert.equal((await prisma.documentDeletionRequest.findUnique({ where: { id: body.requestId } })).status, "pending")
  assert.equal((await act("approve", body.requestId)).status, 200)
})

test("approval destroys legacy files and thumbnails, or stays pending", async () => {
  const { id } = await archived("Berkas lama", "lama.docx") // no background thumbnail
  const uploads = path.join(tempDir, "uploads")
  const file = path.join(uploads, `lama-${run}.pdf`)
  const thumbnail = path.join(uploads, `thumb_lama ${run}.jpg`)
  fs.mkdirSync(file, { recursive: true }) // a folder cannot be removed as a file
  fs.writeFileSync(thumbnail, "jpeg")
  await prisma.document.update({
    where: { id },
    data: { storagePath: path.basename(file), thumbnailUrl: `/api/files/${encodeURIComponent(path.basename(thumbnail))}` },
  })
  const { body } = await requestDeletion(id)
  as("admin")
  assert.equal((await act("approve", body.requestId)).status, 500)
  assert.equal((await findDoc(id)).deletionStatus, "pending_deletion")

  fs.rmdirSync(file)
  fs.writeFileSync(file, "%PDF")
  assert.equal((await act("approve", body.requestId)).status, 200)
  assert.deepEqual(fs.readdirSync(uploads), [])
})

test("re-embedding cannot bring back a document destroyed in the meantime", async () => {
  const { id } = await archived("Balapan")
  await prisma.document.update({ where: { id }, data: { embeddingSkipped: true, ocrFullText: null } }) // forces OCR
  duringEmbedding = async () => {
    as("owner")
    const { body } = await requestDeletion(id)
    as("admin")
    assert.equal((await act("approve", body.requestId)).status, 200)
  }
  as("admin")
  assert.equal((await act("embed", id)).status, 409)
  const [row] = await prisma.$queryRaw`SELECT deletion_status, embedding IS NULL AS empty, "ocrFullText" AS text FROM documents WHERE id = ${id}`
  assert.deepEqual(row, { deletion_status: "deleted", empty: true, text: null })
  assert.equal((await act("embed", id)).status, 409, "nor afterwards")
})

test("Purge All removes every deleted record and nothing else", async (t) => {
  // It covers every user, and .env may name a database with real proofs of deletion in it.
  const real = await prisma.document.count({ where: { deletionStatus: "deleted", category: { not: category } } })
  if (real > 0) return t.skip("the database holds real deleted documents; set TEST_DATABASE_URL to an empty one")

  const active = await archived("Tetap aktif")
  const pending = await archived("Tetap menunggu")
  await requestDeletion(pending.id)
  const deleted = [await archived("Lama satu"), await archived("Lama dua")]
  for (const { id } of deleted) {
    as("owner")
    const { body } = await requestDeletion(id)
    as("admin")
    await act("approve", body.requestId)
  }
  const purgeAll = () => call(routes.trash.DELETE, { method: "DELETE", body: { all: true } })

  as("owner")
  assert.equal((await purgeAll()).status, 403)
  as("admin")
  assert.equal((await call(routes.trash.DELETE, { method: "DELETE", body: {} })).status, 400, "never by accident")
  const listed = (await call(routes.trash.GET)).body.counts.completed
  const res = await purgeAll()
  assert.equal(res.status, 200)
  assert.equal(res.body.deletedCount, listed)
  assert.equal(res.body.errorCount, 0)

  for (const { id } of deleted) assert.equal(await findDoc(id), null)
  assert.equal((await findDoc(active.id)).deletionStatus, "active")
  assert.equal((await findDoc(pending.id)).deletionStatus, "pending_deletion")
  assert.equal(stored("trash", pending.id), true)
  const { counts } = (await call(routes.trash.GET)).body
  assert.equal(counts.completed, 0)
  assert.equal("trash" in counts, false, "there is no Karantina")
  const logs = await prisma.auditLog.findMany({ where: { userId: users.admin.id, actionType: "delete_permanent" } })
  for (const title of ["Lama satu", "Lama dua"]) assert(logs.some((log) => log.targetResource === `${title} ${run}`), title)
})

test("the storage meter shows what the documents really occupy", async () => {
  await prisma.setting.deleteMany({ where: { key: "storage_limit_gb" } })
  const usage = async () => (await call(routes.storageUsage.GET)).body
  const before = await usage()
  assert.equal(before.limitBytes, 10_737_418_240, "10 GB until an Admin changes it")

  const add = (dir, bytes) => {
    const folder = path.join(tempDir, "storage", dir, "meter")
    fs.mkdirSync(folder, { recursive: true })
    fs.writeFileSync(path.join(folder, "original.pdf"), Buffer.alloc(bytes))
  }
  add("documents", 1000)
  add("trash", 200)
  add("temp", 30)
  add("models", 5000) // AI models are not documents
  const after = await usage()
  assert.equal(after.usedBytes - before.usedBytes, 1230)
  assert.equal(after.documentCount, await prisma.document.count({ where: { deletionStatus: "active", deletedAt: null } }))

  as(null)
  assert.equal((await call(routes.storageUsage.GET)).status, 401)
  for (const dir of ["documents", "trash", "temp", "models"]) fs.rmSync(path.join(tempDir, "storage", dir, "meter"), { recursive: true })
})

const setLimit = (gb) => call(routes.settings.PATCH, { method: "PATCH", body: { storage_limit_gb: gb } })

test("only an Admin sets the Storage Limit", async () => {
  assert.equal((await setLimit("5")).status, 403)
  as("admin")
  assert.equal((await setLimit("2.5")).status, 200)
  for (const bad of ["", "0", "-1", "abc", "Infinity", true, null]) assert.equal((await setLimit(bad)).status, 400, String(bad))
  assert.equal((await call(routes.storageUsage.GET)).body.limitBytes, 2_684_354_560)
})

test("a full storage stops every new file but not the archival of one already uploaded", async () => {
  const { body: waiting } = await upload()
  await processed(waiting.jobId)
  const jobs = () => prisma.documentUploadJob.count({ where: { userId: { in: Object.values(users).map((u) => u.id) } } })
  const temp = () => fs.readdirSync(path.join(tempDir, "storage", "temp")).length
  const before = [await jobs(), temp()]

  await setting("storage_limit_gb", "0.000000001") // one byte
  for (const name of ["owner", "admin"]) {
    as(name)
    const res = await upload()
    assert.equal(res.status, 507, name)
    assert.match(res.body.error, /penuh/i)
    const scan = await call(routes.scanSave.POST, { method: "POST", body: { sessionId: "s1", corners: [] } })
    assert.equal(scan.status, 507, name)
  }
  assert.deepEqual([await jobs(), temp()], before, "a refused upload leaves nothing behind")

  as("owner")
  assert.equal((await confirm(waiting.jobId, "Sudah diunggah")).status, 200)

  await setting("storage_limit_gb", "1")
  assert.equal((await upload()).status, 200, "raising the limit opens uploads again")
})

test("the list is filtered, sorted and paged over the whole Archive", async () => {
  const listCategory = `${category} daftar`
  const make = (n, userId) => ({
    title: `Dok ${String(n).padStart(3, "0")}`, category: listCategory, year: 2000 + (n % 3),
    classificationCode: n % 2 ? "A" : "B", uploadedById: userId, uploadedBy: `Pegawai ${run}`,
  })
  await prisma.document.createMany({
    data: Array.from({ length: 60 }, (_, n) => make(n, n < 5 ? users.other.id : users.owner.id)),
  })
  try {
    const list = async (query) => {
      const { body } = await call(routes.documents.GET, { url: `/?category=${encodeURIComponent(listCategory)}&${query}` })
      return { ...body, titles: body.documents.map((d) => d.title) }
    }
    const first = await list("sort=title_asc")
    const second = await list("sort=title_asc&offset=50")
    assert.equal(first.total, 60)
    assert.equal(first.documents.length, 50)
    assert.equal(new Set([...first.titles, ...second.titles]).size, 60)
    assert.equal(first.titles[0], "Dok 000")
    assert.equal((await list("sort=title_desc")).titles[0], "Dok 059")
    assert.equal((await list("classificationCode=A&year=2001")).total, 10)
    assert.equal((await list("mine=1")).total, 55, "same display name is not mine")
    assert.equal((await list("sort=ngawur&limit=x&offset=-1")).documents.length, 50)
    for (const year of [2000, 2001, 2002]) assert.ok(first.years.includes(year))
  } finally {
    await prisma.document.deleteMany({ where: { category: listCategory } })
  }
})

test("dates written in words are shown as typed", async () => {
  const { formatDate } = await import("@/lib/document-types")
  assert.equal(formatDate("12 Januari 2024"), "12 Januari 2024")
  assert.equal(formatDate("2024-99-99"), "2024-99-99")
  assert.match(formatDate("2024-01-12"), /12 Jan 2024/)
  assert.equal(formatDate(""), "-")
})

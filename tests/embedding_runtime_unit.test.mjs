import "./register-ts-alias.mjs"
import assert from "node:assert/strict"
import http from "node:http"
import { readFileSync, mkdirSync, writeFileSync, rmSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const envPath = path.join(__dirname, "../.env")
const envLines = readFileSync(envPath, "utf8").split(/\r?\n/)
for (const line of envLines) {
  const m = line.match(/^([^#=]+)=["']?(.+?)["']?\s*$/)
  if (m) process.env[m[1].trim()] = m[2].trim()
}

const { default: prisma } = await import("@/lib/db")
const {
  generateEmbeddingWithMeta,
  getActiveEmbeddingConfig,
  testOpenAICompatibleEmbedding,
} = await import("@/lib/embedding")
const { EMBEDDING_SETTING_KEYS } = await import("@/lib/embedding-config")
const { embedSingleDocument, getArchiveEmbeddingStats } = await import("@/lib/semantic-index")
const { getLatestReindexJob, startBulkReindexJob } = await import("@/lib/embedding-reindex")

function makeUnitVec(dim, idx = 0) {
  const v = new Array(dim).fill(0)
  v[idx] = 1
  return v
}

async function runTests() {
  const settingKeys = Object.values(EMBEDDING_SETTING_KEYS)
  const backupSettings = await prisma.setting.findMany({
    where: { key: { in: settingKeys } },
  })

  const origOcrUrl = process.env.OCR_SERVICE_URL
  let mockServer = null
  const createdDocIds = []
  let createdJobId = null
  let createdJobIds = []
  let ocrCalled = false
  let failOcrWith503 = false

  try {
    let openaiAttempts = 0

    mockServer = http.createServer(async (req, res) => {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      const bodyStr = Buffer.concat(chunks).toString("utf8")
      const isJson = req.headers["content-type"]?.includes("application/json")
      const body = bodyStr && isJson ? JSON.parse(bodyStr) : {}

      if (req.url === "/v1/embeddings") {
        openaiAttempts++
        if (openaiAttempts === 1 && body.model === "retry-model") {
          res.writeHead(429, { "Content-Type": "application/json", "Retry-After": "0" })
          res.end(JSON.stringify({ error: { message: "rate limit" } }))
          return
        }
        const dim = body.model === "custom-1536" ? 1536 : 768
        res.writeHead(200, { "Content-Type": "application/json" })
        res.end(
          JSON.stringify({
            data: [{ embedding: makeUnitVec(dim, 2) }],
          })
        )
        return
      }

      if (req.url === "/embeddings/embed") {
        res.writeHead(200, { "Content-Type": "application/json" })
        res.end(
          JSON.stringify({
            success: true,
            model: body.model,
            dimensions: 1024,
            embeddings: [makeUnitVec(1024, 5)],
          })
        )
        return
      }

      if (req.url === "/extract") {
        ocrCalled = true
        if (failOcrWith503) {
          res.writeHead(503, { "Content-Type": "application/json" })
          res.end(JSON.stringify({ success: false, error: "OCR busy" }))
          return
        }
        res.writeHead(200, { "Content-Type": "application/json" })
        res.end(JSON.stringify({ success: true, text: "OCR text" }))
        return
      }

      res.writeHead(404)
      res.end()
    })

    await new Promise((resolve) => mockServer.listen(0, "127.0.0.1", resolve))
    const port = mockServer.address().port
    const baseUrl = `http://127.0.0.1:${port}/v1`
    process.env.OCR_SERVICE_URL = `http://127.0.0.1:${port}`

    // 1. Test OpenAI-compatible probe + retry on 429
    const probeRetry = await testOpenAICompatibleEmbedding({
      baseUrl,
      apiKey: "test-key",
      model: "retry-model",
    })
    assert.equal(probeRetry.dimensions, 768)
    assert.equal(openaiAttempts, 2, "must retry once on 429")

    const probe1536 = await testOpenAICompatibleEmbedding({
      baseUrl,
      apiKey: "",
      model: "custom-1536",
    })
    assert.equal(probe1536.dimensions, 1536)

    // 2. Persist OpenAI-compatible config in DB and generate embedding
    await prisma.$transaction([
      prisma.setting.upsert({
        where: { key: EMBEDDING_SETTING_KEYS.provider },
        create: { key: EMBEDDING_SETTING_KEYS.provider, value: "openai_compatible" },
        update: { value: "openai_compatible" },
      }),
      prisma.setting.upsert({
        where: { key: EMBEDDING_SETTING_KEYS.baseUrl },
        create: { key: EMBEDDING_SETTING_KEYS.baseUrl, value: baseUrl },
        update: { value: baseUrl },
      }),
      prisma.setting.upsert({
        where: { key: EMBEDDING_SETTING_KEYS.model },
        create: { key: EMBEDDING_SETTING_KEYS.model, value: "custom-1536" },
        update: { value: "custom-1536" },
      }),
      prisma.setting.upsert({
        where: { key: EMBEDDING_SETTING_KEYS.dimensions },
        create: { key: EMBEDDING_SETTING_KEYS.dimensions, value: "1536" },
        update: { value: "1536" },
      }),
    ])

    const cfgOpenAI = await getActiveEmbeddingConfig()
    assert.equal(cfgOpenAI.provider, "openai_compatible")
    assert.equal(cfgOpenAI.model, "custom-1536")
    assert.equal(cfgOpenAI.dimensions, 1536)

    const embOpenAI = await generateEmbeddingWithMeta("tes arsip")
    assert.equal(embOpenAI.provider, "openai_compatible")
    assert.equal(embOpenAI.dimensions, 1536)

    // 3. Switch DB config to local BAAI/bge-m3 and verify generateEmbeddingWithMeta + embedSingleDocument
    await prisma.$transaction([
      prisma.setting.upsert({
        where: { key: EMBEDDING_SETTING_KEYS.provider },
        create: { key: EMBEDDING_SETTING_KEYS.provider, value: "local" },
        update: { value: "local" },
      }),
      prisma.setting.upsert({
        where: { key: EMBEDDING_SETTING_KEYS.localModel },
        create: { key: EMBEDDING_SETTING_KEYS.localModel, value: "BAAI/bge-m3" },
        update: { value: "BAAI/bge-m3" },
      }),
      prisma.setting.upsert({
        where: { key: EMBEDDING_SETTING_KEYS.model },
        create: { key: EMBEDDING_SETTING_KEYS.model, value: "BAAI/bge-m3" },
        update: { value: "BAAI/bge-m3" },
      }),
      prisma.setting.upsert({
        where: { key: EMBEDDING_SETTING_KEYS.dimensions },
        create: { key: EMBEDDING_SETTING_KEYS.dimensions, value: "1024" },
        update: { value: "1024" },
      }),
    ])

    const embLocal = await generateEmbeddingWithMeta("surat keterangan usaha")
    assert.equal(embLocal.provider, "local")
    assert.equal(embLocal.model, "BAAI/bge-m3")
    assert.equal(embLocal.dimensions, 1024)

    // 4. Create doc with stored ocrFullText -> embedSingleDocument must reuse ocrFullText without calling /extract
    const doc = await prisma.document.create({
      data: {
        title: "Surat Reindex Test",
        documentNumber: "999/TEST/2026",
        category: "Umum",
        year: 2026,
        uploadedBy: "Test",
        ocrFullText: "Isi surat sudah hasil OCR sebelumnya.",
        embeddingSkipped: true,
      },
    })
    createdDocIds.push(doc.id)

    const statsBefore = await getArchiveEmbeddingStats()
    assert(statsBefore.needsReembedCount >= 1)

    const reembedded = await embedSingleDocument(doc.id)
    assert.equal(reembedded.model, "BAAI/bge-m3")
    assert.equal(reembedded.dimensions, 1024)
    assert.equal(ocrCalled, false, "must reuse stored ocrFullText instead of re-running OCR")

    const updatedDoc = await prisma.document.findUnique({ where: { id: doc.id } })
    assert.equal(updatedDoc.embeddingSkipped, false)
    assert.equal(updatedDoc.embeddingModel, "BAAI/bge-m3")
    assert.equal(updatedDoc.embeddingDim, 1024)

    // 5. Verify bulk reindex runner on two temporary outdated docs (without touching real docs)
    const docBulk1 = await prisma.document.create({
      data: {
        title: "Bulk Reindex Doc 1",
        documentNumber: "BULK-1",
        category: "Umum",
        year: 2026,
        uploadedBy: "Test",
        ocrFullText: "Dokumen satu untuk uji reindex massal.",
        embeddingSkipped: false,
        embeddingModel: "nvidia/nemotron-3-embed-1b:free",
        embeddingDim: 2048,
      },
    })
    const docBulk2 = await prisma.document.create({
      data: {
        title: "Bulk Reindex Doc 2",
        documentNumber: "BULK-2",
        category: "Umum",
        year: 2026,
        uploadedBy: "Test",
        ocrFullText: "Dokumen dua untuk uji reindex massal.",
        embeddingSkipped: true,
      },
    })
    createdDocIds.push(docBulk1.id, docBulk2.id)

    const job = await startBulkReindexJob("UnitTest", {
      documentIds: [docBulk1.id, docBulk2.id],
    })
    createdJobId = job.id

    let finalJob = await getLatestReindexJob()
    const deadline = Date.now() + 5000
    while (finalJob && (finalJob.status === "queued" || finalJob.status === "running") && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 50))
      finalJob = await getLatestReindexJob()
    }

    assert.equal(finalJob?.status, "completed")
    assert.equal(finalJob?.totalDocs, 2)
    assert.equal(finalJob?.processedDocs, 2)
    assert.equal(finalJob?.succeededDocs, 2)
    assert.equal(finalJob?.failedDocs, 0)

    const afterBulk1 = await prisma.document.findUnique({ where: { id: docBulk1.id } })
    const afterBulk2 = await prisma.document.findUnique({ where: { id: docBulk2.id } })
    assert.equal(afterBulk1.embeddingModel, "BAAI/bge-m3")
    assert.equal(afterBulk1.embeddingDim, 1024)
    assert.equal(afterBulk2.embeddingModel, "BAAI/bge-m3")
    assert.equal(afterBulk2.embeddingDim, 1024)
    assert.equal(afterBulk2.embeddingSkipped, false)

    // 6. Verify OCR outage is NOT swallowed during allowMetadataFallbackOnMissingFile: true,
    // while genuinely missing disk file DOES fall back to metadata.
    const tmpRelDir = path.join("documents", "unit-test-ocr-fail")
    const tmpAbsDir = path.join(process.cwd(), "storage", tmpRelDir)
    mkdirSync(tmpAbsDir, { recursive: true })
    writeFileSync(path.join(tmpAbsDir, "original.pdf"), "dummy pdf bytes")

    const docWithFileNoOcr = await prisma.document.create({
      data: {
        title: "Doc With File OCR Down",
        documentNumber: "OCR-DOWN-1",
        category: "Umum",
        year: 2026,
        uploadedBy: "Test",
        storagePath: "documents/unit-test-ocr-fail/original.pdf",
        ocrFullText: null,
        embeddingSkipped: true,
      },
    })
    const docMissingFileNoOcr = await prisma.document.create({
      data: {
        title: "Doc Missing File Metadata Fallback",
        documentNumber: "MISSING-FILE-1",
        category: "Umum",
        year: 2026,
        uploadedBy: "Test",
        storagePath: "documents/does-not-exist-anywhere/original.pdf",
        ocrFullText: null,
        embeddingSkipped: true,
      },
    })
    createdDocIds.push(docWithFileNoOcr.id, docMissingFileNoOcr.id)

    failOcrWith503 = true
    await assert.rejects(
      () => embedSingleDocument(docWithFileNoOcr.id, { allowMetadataFallbackOnMissingFile: true }),
      /OCR_UNAVAILABLE/,
      "OCR service outage must NOT silently mark un-OCR'd doc as indexed"
    )
    const afterOcrDown = await prisma.document.findUnique({ where: { id: docWithFileNoOcr.id } })
    assert.equal(afterOcrDown.embeddingSkipped, true)

    failOcrWith503 = false
    const missingFallback = await embedSingleDocument(docMissingFileNoOcr.id, {
      allowMetadataFallbackOnMissingFile: true,
    })
    assert.equal(missingFallback.model, "BAAI/bge-m3")
    rmSync(tmpAbsDir, { recursive: true, force: true })

    // 7. Concurrent startBulkReindexJob double-start must reject the second call
    const docRace = await prisma.document.create({
      data: {
        title: "Doc Race Test",
        documentNumber: "RACE-1",
        category: "Umum",
        year: 2026,
        uploadedBy: "Test",
        ocrFullText: "Race test document text.",
        embeddingSkipped: true,
      },
    })
    createdDocIds.push(docRace.id)

    const [race1, race2] = await Promise.allSettled([
      startBulkReindexJob("UnitTestRace1", { documentIds: [docRace.id] }),
      startBulkReindexJob("UnitTestRace2", { documentIds: [docRace.id] }),
    ])
    const fulfilled = [race1, race2].filter((r) => r.status === "fulfilled")
    const rejected = [race1, race2].filter((r) => r.status === "rejected")
    assert.equal(fulfilled.length, 1, "Only one concurrent reindex start may succeed")
    assert.equal(rejected.length, 1, "Second concurrent reindex start must be rejected")
    assert.equal(rejected[0].reason.message, "REINDEX_ALREADY_RUNNING")
    createdJobIds.push(fulfilled[0].value.id)

    // Wait for race job completion before restoring settings
    let raceJob = await getLatestReindexJob()
    const raceDeadline = Date.now() + 5000
    while (raceJob && (raceJob.status === "queued" || raceJob.status === "running") && Date.now() < raceDeadline) {
      await new Promise((r) => setTimeout(r, 50))
      raceJob = await getLatestReindexJob()
    }
    assert.equal(raceJob?.status, "completed")

    console.log("PASS: embedding runtime, provider switching, and reindex unit tests passed")
  } finally {
    if (createdDocIds.length > 0) {
      await prisma.document.deleteMany({ where: { id: { in: createdDocIds } } })
    }
    const allJobIds = [createdJobId, ...createdJobIds].filter(Boolean)
    if (allJobIds.length > 0) {
      await prisma.embeddingReindexJob.deleteMany({ where: { id: { in: allJobIds } } })
    }
    rmSync(path.join(process.cwd(), "storage", "documents", "unit-test-ocr-fail"), {
      recursive: true,
      force: true,
    })
    await prisma.setting.deleteMany({ where: { key: { in: settingKeys } } })
    if (backupSettings.length > 0) {
      await prisma.$transaction(
        backupSettings.map((row) =>
          prisma.setting.create({ data: { key: row.key, value: row.value } })
        )
      )
    }
    if (origOcrUrl === undefined) {
      delete process.env.OCR_SERVICE_URL
    } else {
      process.env.OCR_SERVICE_URL = origOcrUrl
    }
    if (mockServer) {
      await new Promise((resolve) => mockServer.close(resolve))
    }
    await prisma.$disconnect()
  }
}

runTests().catch((err) => {
  console.error(err)
  process.exit(1)
})

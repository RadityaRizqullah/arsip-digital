import "./register-ts-alias.mjs"
import { registerHooks } from "node:module"
import assert from "node:assert/strict"
import crypto from "node:crypto"
import http from "node:http"
import { readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const nextHeadersStub = `
export async function cookies() {
  return {
    get(name) {
      if (name === "earsip_session" && globalThis.__testSessionToken) {
        return { name, value: globalThis.__testSessionToken };
      }
      return undefined;
    }
  };
}
`

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/headers") {
      return {
        url: `data:text/javascript;base64,${Buffer.from(nextHeadersStub).toString("base64")}`,
        shortCircuit: true,
      }
    }
    if (specifier === "next/server") {
      return nextResolve("next/server.js", context)
    }
    return nextResolve(specifier, context)
  },
})

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const envPath = path.join(__dirname, "../.env")
const envLines = readFileSync(envPath, "utf8").split(/\r?\n/)
for (const line of envLines) {
  const m = line.match(/^([^#=]+)=["']?(.+?)["']?\s*$/)
  if (m) process.env[m[1].trim()] = m[2].trim()
}

const { NextRequest } = await import("next/server.js")
const { default: prisma } = await import("@/lib/db")
const { EMBEDDING_SETTING_KEYS } = await import("@/lib/embedding-config")
const settingsRoute = await import("@/app/api/settings/route")
const configRoute = await import("@/app/api/admin/embeddings/config/route")
const testRoute = await import("@/app/api/admin/embeddings/test/route")
const reindexRoute = await import("@/app/api/admin/embeddings/reindex/route")
const searchRoute = await import("@/app/api/search/route")
const docsRoute = await import("@/app/api/documents/route")
const docByIdRoute = await import("@/app/api/documents/[id]/route")
const docEmbedRoute = await import("@/app/api/documents/[id]/embed/route")

function unitVec(dim, idx = 0) {
  const v = new Array(dim).fill(0)
  v[idx] = 1
  return v
}

function makeReq(url, method = "GET", body = undefined) {
  const init = { method, headers: { "Content-Type": "application/json" } }
  if (body !== undefined) {
    init.body = JSON.stringify(body)
  }
  return new NextRequest(url, init)
}

async function runRouteTests() {
  const settingKeys = [
    ...Object.values(EMBEDDING_SETTING_KEYS),
    "semantic_search_enabled",
    "ai_suggest_enabled",
  ]
  const backupSettings = await prisma.setting.findMany({
    where: { key: { in: settingKeys } },
  })
  const origOcrUrl = process.env.OCR_SERVICE_URL
  const origOpenRouterKey = process.env.OPENROUTER_API_KEY

  const createdUserIds = []
  const createdDocIds = []
  const createdJobIds = []
  let mockServer = null

  try {
    const authHeadersSeen = []
    mockServer = http.createServer(async (req, res) => {
      const chunks = []
      for await (const c of req) chunks.push(c)
      const bodyStr = Buffer.concat(chunks).toString("utf8")
      const body = bodyStr ? JSON.parse(bodyStr) : {}

      if (req.url === "/v1/embeddings" || req.url === "/alt/v1/embeddings") {
        authHeadersSeen.push({ url: req.url, auth: req.headers.authorization ?? null })
        const dim = body.model === "custom-1536" ? 1536 : 768
        res.writeHead(200, { "Content-Type": "application/json" })
        res.end(JSON.stringify({ data: [{ embedding: unitVec(dim, 1) }] }))
        return
      }

      if (req.url === "/embeddings/models") {
        res.writeHead(200, { "Content-Type": "application/json" })
        res.end(
          JSON.stringify({
            success: true,
            models: [
              {
                model_id: "BAAI/bge-m3",
                display_name: "BAAI/bge-m3",
                description: "test",
                dimensions: 1024,
                max_length: 8192,
                quantization: "INT8 ONNX",
                status: "installed",
                installed: true,
                loaded: false,
                downloaded_bytes: 100,
                total_bytes: 100,
                progress_percent: 100,
                current_file: null,
                error: null,
              },
            ],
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
            embeddings: [unitVec(1024, 1)],
          })
        )
        return
      }

      res.writeHead(404)
      res.end()
    })

    await new Promise((resolve) => mockServer.listen(0, "127.0.0.1", resolve))
    const port = mockServer.address().port
    const primaryBaseUrl = `http://127.0.0.1:${port}/v1`
    const altBaseUrl = `http://127.0.0.1:${port}/alt/v1`
    process.env.OCR_SERVICE_URL = `http://127.0.0.1:${port}`
    process.env.OPENROUTER_API_KEY = "sk-or-env-route-secret-1234"

    // Create test admin and asn users + sessions
    const adminToken = `tok-admin-${crypto.randomUUID()}`
    const asnToken = `tok-asn-${crypto.randomUUID()}`
    const adminUser = await prisma.user.create({
      data: {
        name: "Route Test Admin",
        identifier: `rt-admin-${Date.now()}`,
        passwordHash: "x",
        role: "admin",
        sessions: {
          create: { token: adminToken, expiresAt: new Date(Date.now() + 3600_000) },
        },
      },
    })
    const asnUser = await prisma.user.create({
      data: {
        name: "Route Test ASN",
        identifier: `rt-asn-${Date.now()}`,
        passwordHash: "x",
        role: "asn",
        sessions: {
          create: { token: asnToken, expiresAt: new Date(Date.now() + 3600_000) },
        },
      },
    })
    createdUserIds.push(adminUser.id, asnUser.id)

    // 1. Authorization checks on admin routes
    globalThis.__testSessionToken = asnToken
    const asnConfigRes = await configRoute.GET()
    assert.equal(asnConfigRes.status, 403)
    const asnPatchRes = await settingsRoute.PATCH(
      makeReq("http://localhost/api/settings", "PATCH", { semantic_search_enabled: "true" })
    )
    assert.equal(asnPatchRes.status, 403)

    // 2. Save OpenAI-compatible config with DB API key, then verify key is NEVER returned in GET /api/settings
    globalThis.__testSessionToken = adminToken
    const saveOpenAiRes = await configRoute.PUT(
      makeReq("http://localhost/api/admin/embeddings/config", "PUT", {
        provider: "openai_compatible",
        baseUrl: primaryBaseUrl,
        model: "custom-1536",
        apiKey: "sk-custom-host-secret-9999",
      })
    )
    const saveOpenAiData = await saveOpenAiRes.json()
    assert.equal(saveOpenAiRes.status, 200, JSON.stringify(saveOpenAiData))
    assert.equal(saveOpenAiData.config.provider, "openai_compatible")
    assert.equal(saveOpenAiData.config.model, "custom-1536")
    assert.equal(saveOpenAiData.config.dimensions, 1536)
    assert.equal("apiKey" in saveOpenAiData.config, false)

    // Admin GET /api/settings -> masked only; ASN GET /api/settings -> no secret hints
    const adminSettingsData = await (await settingsRoute.GET()).json()
    assert.equal(adminSettingsData.settings.embedding_api_key, undefined)
    assert.equal(adminSettingsData.settings.embedding_api_key_set, "true")
    assert.equal(adminSettingsData.settings.embedding_api_key_masked, "sk-cu••••9999")

    globalThis.__testSessionToken = asnToken
    const asnSettingsData = await (await settingsRoute.GET()).json()
    assert.equal(asnSettingsData.settings.embedding_api_key, undefined)
    assert.equal(asnSettingsData.settings.embedding_api_key_masked, undefined)
    assert.equal(asnSettingsData.settings.embedding_has_api_key, undefined)

    // 3. Test & Save switching to a DIFFERENT baseUrl without entering apiKey must NOT leak prior key or .env key
    globalThis.__testSessionToken = adminToken
    authHeadersSeen.length = 0
    const testAltRes = await testRoute.POST(
      makeReq("http://localhost/api/admin/embeddings/test", "POST", {
        baseUrl: altBaseUrl,
        model: "custom-768",
      })
    )
    assert.equal(testAltRes.status, 200)
    assert.equal(authHeadersSeen[0].auth, null, "Test against new baseUrl must not send previous host API key")

    const saveAltRes = await configRoute.PUT(
      makeReq("http://localhost/api/admin/embeddings/config", "PUT", {
        provider: "openai_compatible",
        baseUrl: altBaseUrl,
        model: "custom-1536",
      })
    )
    const saveAltData = await saveAltRes.json()
    assert.equal(saveAltRes.status, 200)
    assert.equal(saveAltData.config.hasApiKey, false, "Old host DB key must be cleared when switching hosts without new key")

    // 4. Switch to Local BAAI/bge-m3 -> must preserve openAiModel = "custom-1536"
    const saveLocalRes = await configRoute.PUT(
      makeReq("http://localhost/api/admin/embeddings/config", "PUT", {
        provider: "local",
        localModel: "BAAI/bge-m3",
      })
    )
    const saveLocalData = await saveLocalRes.json()
    assert.equal(saveLocalRes.status, 200, JSON.stringify(saveLocalData))
    assert.equal(saveLocalData.config.provider, "local")
    assert.equal(saveLocalData.config.model, "BAAI/bge-m3")
    assert.equal(saveLocalData.config.dimensions, 1024)
    assert.equal(saveLocalData.config.openAiModel, "custom-1536")

    const getLocalData = await (await configRoute.GET()).json()
    assert.equal(getLocalData.config.openAiModel, "custom-1536")

    // 5. Block config updates while a reindex job is running
    const runningJob = await prisma.embeddingReindexJob.create({
      data: {
        status: "running",
        targetModel: "BAAI/bge-m3",
        targetDim: 1024,
        totalDocs: 1,
        triggeredBy: "RouteTest",
      },
    })
    createdJobIds.push(runningJob.id)
    // Simulate in-process active marker so getLatestReindexJob does not mark it interrupted
    globalThis.__arsipReindexActiveJobId = runningJob.id
    const blockedSaveRes = await configRoute.PUT(
      makeReq("http://localhost/api/admin/embeddings/config", "PUT", {
        provider: "local",
        localModel: "BAAI/bge-m3",
      })
    )
    assert.equal(blockedSaveRes.status, 409)
    globalThis.__arsipReindexActiveJobId = undefined
    await prisma.embeddingReindexJob.update({
      where: { id: runningJob.id },
      data: { status: "completed", finishedAt: new Date() },
    })

    // 6. POST /api/documents, PUT /api/documents/[id], POST /api/documents/[id]/embed, and POST /api/search
    await prisma.setting.upsert({
      where: { key: "semantic_search_enabled" },
      create: { key: "semantic_search_enabled", value: "true" },
      update: { value: "true" },
    })

    const createRes = await docsRoute.POST(
      makeReq("http://localhost/api/documents", "POST", {
        title: "Route Test Surat Domisili",
        documentNumber: "RT-001",
        category: "RouteTestCat",
        year: "2026",
        date: "2026-12-30",
        description: "Dokumen uji route",
        tags: "domisili,test",
        storageLocation: "Rak 1",
        ocrFullText: "Surat keterangan domisili uji coba route handler.",
      })
    )
    const createData = await createRes.json()
    assert.equal(createRes.status, 200, JSON.stringify(createData))
    createdDocIds.push(createData.id)

    // PUT updates document and returns synced embedding fields
    const putRes = await docByIdRoute.PUT(
      makeReq(`http://localhost/api/documents/${createData.id}`, "PUT", {
        title: "Route Test Surat Domisili Revisi",
      }),
      { params: Promise.resolve({ id: createData.id }) }
    )
    const putData = await putRes.json()
    assert.equal(putRes.status, 200)
    assert.equal(putData.document.embeddingSkipped, false)
    assert.equal(putData.document.embeddingModel, "BAAI/bge-m3")
    assert.equal(putData.document.embeddingDim, 1024)

    // Embed Now rejects already-indexed doc with 409
    const alreadyEmbeddedRes = await docEmbedRoute.POST(
      makeReq(`http://localhost/api/documents/${createData.id}/embed`, "POST"),
      { params: Promise.resolve({ id: createData.id }) }
    )
    assert.equal(alreadyEmbeddedRes.status, 409)

    // Create a mismatched 2048-dim doc under same model name & category -> search must not crash and must return only 1024-dim doc
    const badDoc = await prisma.document.create({
      data: {
        title: "Mismatched 2048 Doc",
        documentNumber: "RT-002",
        category: "RouteTestCat",
        year: 2026,
        uploadedBy: "Route Test Admin",
        embeddingSkipped: false,
        embeddingModel: "BAAI/bge-m3",
        embeddingDim: 2048,
      },
    })
    createdDocIds.push(badDoc.id)
    const vec2048 = `[${unitVec(2048, 1).join(",")}]`
    await prisma.$executeRaw`UPDATE documents SET embedding = ${vec2048}::vector WHERE id = ${badDoc.id}`

    const searchRes = await searchRoute.POST(
      makeReq("http://localhost/api/search", "POST", {
        query: "surat domisili",
        category: "RouteTestCat",
        threshold: 0.2,
      })
    )
    const searchData = await searchRes.json()
    assert.equal(searchRes.status, 200, JSON.stringify(searchData))
    assert.equal(searchData.activeModel, "BAAI/bge-m3")
    assert.equal(searchData.activeDim, 1024)
    assert.equal(searchData.results.length, 1)
    assert.equal(searchData.results[0].id, createData.id)
    assert(searchData.outdatedCount >= 1)

    // Test reindex GET & DELETE
    const reindexGetRes = await reindexRoute.GET()
    assert.equal(reindexGetRes.status, 200)

    console.log("PASS: embedding HTTP route handler integration tests passed")
  } finally {
    globalThis.__testSessionToken = undefined
    globalThis.__arsipReindexActiveJobId = undefined

    if (createdDocIds.length > 0) {
      await prisma.document.deleteMany({ where: { id: { in: createdDocIds } } })
    }
    if (createdJobIds.length > 0) {
      await prisma.embeddingReindexJob.deleteMany({ where: { id: { in: createdJobIds } } })
    }
    if (createdUserIds.length > 0) {
      await prisma.auditLog.deleteMany({ where: { userId: { in: createdUserIds } } })
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } })
    }

    await prisma.setting.deleteMany({ where: { key: { in: settingKeys } } })
    if (backupSettings.length > 0) {
      await prisma.$transaction(
        backupSettings.map((row) =>
          prisma.setting.create({ data: { key: row.key, value: row.value } })
        )
      )
    }

    if (origOcrUrl === undefined) delete process.env.OCR_SERVICE_URL
    else process.env.OCR_SERVICE_URL = origOcrUrl
    if (origOpenRouterKey === undefined) delete process.env.OPENROUTER_API_KEY
    else process.env.OPENROUTER_API_KEY = origOpenRouterKey

    if (mockServer) {
      await new Promise((resolve) => mockServer.close(resolve))
    }
    await prisma.$disconnect()
  }
}

runRouteTests().catch((err) => {
  console.error(err)
  process.exit(1)
})

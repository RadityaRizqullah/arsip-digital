import "./register-ts-alias.mjs"
import assert from "node:assert/strict"
import http from "node:http"
import { readFileSync } from "node:fs"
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
} = await import("@/lib/embedding")

async function testEmbeddingDimensions() {
  try {
    const config = await getActiveEmbeddingConfig()
    assert(Number.isInteger(config.dimensions) && config.dimensions > 0)

    if (config.provider === "local") {
      // Test against live local service if running, otherwise local mock
      let serviceUp = false
      try {
        const health = await fetch(`${(process.env.OCR_SERVICE_URL ?? "http://127.0.0.1:8765").replace(/\/+$/, "")}/health`, {
          signal: AbortSignal.timeout(1500),
        })
        serviceUp = health.ok
      } catch {
        serviceUp = false
      }

      if (serviceUp) {
        const result = await generateEmbeddingWithMeta("uji dimensi embedding dokumen")
        assert.equal(result.model, config.model)
        assert.equal(result.dimensions, config.dimensions)
        assert.equal(result.embedding.length, config.dimensions)
        console.log(`PASS: live local embedding returns ${result.dimensions} dimensions for ${result.model}`)
        return
      }
    }

    // Deterministic verification against a local mock server matching active config dimensions
    const server = http.createServer((req, res) => {
      if (req.url === "/embeddings" || req.url === "/embeddings/embed") {
        const vec = new Array(config.dimensions).fill(0)
        vec[0] = 1
        res.writeHead(200, { "Content-Type": "application/json" })
        if (req.url === "/embeddings/embed") {
          res.end(JSON.stringify({ success: true, model: config.model, dimensions: config.dimensions, embeddings: [vec] }))
        } else {
          res.end(JSON.stringify({ data: [{ embedding: vec }] }))
        }
        return
      }
      res.writeHead(404)
      res.end()
    })
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
    const port = server.address().port
    const origOcrUrl = process.env.OCR_SERVICE_URL
    process.env.OCR_SERVICE_URL = `http://127.0.0.1:${port}`

    try {
      const result = await generateEmbeddingWithMeta("uji dimensi embedding dokumen", {
        ...config,
        baseUrl: `http://127.0.0.1:${port}`,
        apiKey: "mock-key",
      })
      assert.equal(result.dimensions, config.dimensions)
      assert.equal(result.embedding.length, config.dimensions)
      console.log(`PASS: active config (${config.provider}:${config.model}) verified at ${result.dimensions} dimensions`)
    } finally {
      if (origOcrUrl === undefined) delete process.env.OCR_SERVICE_URL
      else process.env.OCR_SERVICE_URL = origOcrUrl
      await new Promise((resolve) => server.close(resolve))
    }
  } finally {
    await prisma.$disconnect()
  }
}

testEmbeddingDimensions().catch((err) => {
  console.error(err)
  process.exit(1)
})

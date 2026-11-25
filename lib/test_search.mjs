// Quick smoke-test: embedding → pgvector search
// Run: node lib/test_search.mjs
import { createRequire } from "module"
import { readFileSync } from "fs"
import path from "path"
import { fileURLToPath } from "url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Load .env manually
const envPath = path.join(__dirname, "../.env")
const envLines = readFileSync(envPath, "utf8").split(/\r?\n/)
for (const line of envLines) {
  const m = line.match(/^([^#=]+)=["']?(.+?)["']?\s*$/)
  if (m) process.env[m[1].trim()] = m[2].trim()
}

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY
const EMBEDDING_MODEL = process.env.OPENROUTER_EMBEDDING_MODEL ?? "nvidia/nemotron-3-embed-1b:free"
const DATABASE_URL = process.env.DATABASE_URL

console.log("=== Phase 1: OpenRouter embedding ===")
console.log("Key prefix:", OPENROUTER_API_KEY?.slice(0, 20) + "...")
console.log("Model:", EMBEDDING_MODEL)

let embedding
try {
  const resp = await fetch("https://openrouter.ai/api/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "http://localhost:3000",
    },
    body: JSON.stringify({ model: EMBEDDING_MODEL, input: "surat keterangan domisili" }),
  })
  const rawBody = await resp.text()
  if (rawBody.trimStart().startsWith("<")) {
    console.error("FAIL: Got HTML response (CDN/rate-limit page):", rawBody.slice(0, 200))
    process.exit(1)
  }
  if (!resp.ok) {
    console.error(`FAIL: HTTP ${resp.status}:`, rawBody.slice(0, 300))
    process.exit(1)
  }
  const data = JSON.parse(rawBody)
  embedding = data?.data?.[0]?.embedding
  if (!embedding?.length) {
    console.error("FAIL: No embedding in response:", JSON.stringify(data).slice(0, 200))
    process.exit(1)
  }
  console.log(`OK: ${embedding.length}-dim embedding, first value: ${embedding[0]}`)
} catch (e) {
  console.error("FAIL:", e.message)
  process.exit(1)
}

console.log("\n=== Phase 2: pgvector search ===")
console.log("DB:", DATABASE_URL?.replace(/:.*@/, ":<REDACTED>@"))

// Dynamically import pg
let pg
try {
  const req = createRequire(import.meta.url)
  pg = req("pg")
} catch {
  console.log("SKIP: 'pg' package not installed — cannot test DB directly")
  console.log("Run the app and hit /api/search to test the full flow.")
  process.exit(0)
}

const { Client } = pg
const client = new Client({ connectionString: DATABASE_URL })
try {
  await client.connect()
  console.log("DB connected OK")

  // Check pgvector extension
  const extRes = await client.query("SELECT extname, extversion FROM pg_extension WHERE extname = 'vector'")
  if (extRes.rows.length === 0) {
    console.error("FAIL: pgvector extension NOT installed")
    process.exit(1)
  }
  console.log(`pgvector: v${extRes.rows[0].extversion} OK`)

  // Check documents table + embedding column
  const colRes = await client.query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'documents' AND column_name = 'embedding'
  `)
  if (colRes.rows.length === 0) {
    console.error("FAIL: documents.embedding column missing — run prisma migrate")
    process.exit(1)
  }
  console.log(`documents.embedding column: ${colRes.rows[0].data_type} OK`)

  // Count docs with embeddings
  const countRes = await client.query(`
    SELECT COUNT(*) as total,
           COUNT(embedding) as with_embedding
    FROM documents WHERE "deletedAt" IS NULL
  `)
  const { total, with_embedding } = countRes.rows[0]
  console.log(`Documents: ${total} total, ${with_embedding} with embeddings`)

  // Try actual vector search
  const vectorStr = `[${embedding.join(",")}]`
  const searchRes = await client.query(`
    SELECT id, title, (1 - (embedding <=> $1::vector)) AS similarity
    FROM documents
    WHERE embedding IS NOT NULL AND "deletedAt" IS NULL
    ORDER BY embedding <=> $1::vector
    LIMIT 3
  `, [vectorStr])
  console.log(`Search returned ${searchRes.rows.length} results`)
  for (const row of searchRes.rows) {
    console.log(`  [${(row.similarity * 100).toFixed(1)}%] ${row.title?.slice(0, 60)}`)
  }
  console.log("\nALL CHECKS PASSED")
} catch (e) {
  console.error("DB FAIL:", e.message)
  process.exit(1)
} finally {
  await client.end()
}

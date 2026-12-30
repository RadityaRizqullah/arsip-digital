import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { PrismaClient } from "@prisma/client"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const envPath = path.join(__dirname, "../.env")
const envLines = readFileSync(envPath, "utf8").split(/\r?\n/)
for (const line of envLines) {
  const m = line.match(/^([^#=]+)=["']?(.+?)["']?\s*$/)
  if (m) process.env[m[1].trim()] = m[2].trim()
}

const prisma = new PrismaClient()

function unitVec(dim, index = 0) {
  const arr = new Array(dim).fill(0)
  arr[index] = 1
  return `[${arr.join(",")}]`
}

async function testDbSchemaAndMixedDimensions() {
  const createdIds = []
  let createdJobId = null

  try {
    // 1. Verify new document columns and embedding_reindex_jobs table exist
    const cols = await prisma.$queryRaw`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'documents'
        AND column_name IN ('embedding_model', 'embedding_dim', 'embedding_skipped')
    `
    const colNames = cols.map((c) => c.column_name)
    assert(colNames.includes("embedding_model"), "documents.embedding_model must exist")
    assert(colNames.includes("embedding_dim"), "documents.embedding_dim must exist")
    assert(colNames.includes("embedding_skipped"), "documents.embedding_skipped must exist")

    // 2. Insert mixed-dimension docs (1024-dim BAAI/bge-m3 + 2048-dim Nemotron + unembedded skipped)
    const doc1024 = await prisma.document.create({
      data: {
        title: "Test Doc 1024 BGE-M3",
        documentNumber: "TEST-1024",
        category: "TestDim",
        year: 2026,
        uploadedBy: "Test",
        embeddingSkipped: false,
        embeddingModel: "BAAI/bge-m3",
        embeddingDim: 1024,
      },
    })
    createdIds.push(doc1024.id)
    const vec1024 = unitVec(1024, 0)
    await prisma.$executeRaw`UPDATE documents SET embedding = ${vec1024}::vector WHERE id = ${doc1024.id}`

    const doc2048 = await prisma.document.create({
      data: {
        title: "Test Doc 2048 Nemotron",
        documentNumber: "TEST-2048",
        category: "TestDim",
        year: 2026,
        uploadedBy: "Test",
        embeddingSkipped: false,
        embeddingModel: "nvidia/nemotron-3-embed-1b:free",
        embeddingDim: 2048,
      },
    })
    createdIds.push(doc2048.id)
    const vec2048 = unitVec(2048, 0)
    await prisma.$executeRaw`UPDATE documents SET embedding = ${vec2048}::vector WHERE id = ${doc2048.id}`

    const doc2048SameModel = await prisma.document.create({
      data: {
        title: "Test Doc 2048 Same Model Name Collision",
        documentNumber: "TEST-COLLIDE",
        category: "TestDim",
        year: 2026,
        uploadedBy: "Test",
        embeddingSkipped: false,
        embeddingModel: "BAAI/bge-m3",
        embeddingDim: 2048,
      },
    })
    createdIds.push(doc2048SameModel.id)
    await prisma.$executeRaw`UPDATE documents SET embedding = ${vec2048}::vector WHERE id = ${doc2048SameModel.id}`

    const docSkipped = await prisma.document.create({
      data: {
        title: "Test Doc Skipped",
        documentNumber: "TEST-SKIP",
        category: "TestDim",
        year: 2026,
        uploadedBy: "Test",
        embeddingSkipped: true,
      },
    })
    createdIds.push(docSkipped.id)

    // 3. Query with 1024-dim vector using the materialized CTE query from /api/search
    // Must NOT crash even when another row has the same embedding_model name with 2048 dims!
    const searchSql = `
      WITH candidates AS MATERIALIZED (
        SELECT d.id, d.title, d.embedding
        FROM documents d
        WHERE d.embedding IS NOT NULL
          AND d.embedding_skipped = false
          AND d.embedding_dim = $2
          AND vector_dims(d.embedding) = $2
          AND (
            d.embedding_model = $3
            OR (d.embedding_model IS NULL AND $3 = $4)
          )
          AND d.category = 'TestDim'
          AND d."deletedAt" IS NULL
      )
      SELECT c.id, c.title, (1 - (c.embedding <=> $1::vector)) AS similarity
      FROM candidates c
      WHERE (1 - (c.embedding <=> $1::vector)) >= 0.2
      ORDER BY c.embedding <=> $1::vector
      LIMIT 10
    `

    const rows1024 = await prisma.$queryRawUnsafe(
      searchSql,
      vec1024,
      1024,
      "BAAI/bge-m3",
      "nvidia/nemotron-3-embed-1b:free"
    )
    assert.equal(rows1024.length, 1, "1024-dim search must return only matching 1024-dim row")
    assert.equal(rows1024[0].id, doc1024.id)

    const rows2048 = await prisma.$queryRawUnsafe(
      searchSql,
      vec2048,
      2048,
      "nvidia/nemotron-3-embed-1b:free",
      "nvidia/nemotron-3-embed-1b:free"
    )
    assert.equal(rows2048.length, 1, "2048-dim search must return only matching 2048-dim row")
    assert.equal(rows2048[0].id, doc2048.id)

    // 4. Verify EmbeddingReindexJob model lifecycle
    const job = await prisma.embeddingReindexJob.create({
      data: {
        status: "queued",
        targetModel: "BAAI/bge-m3",
        targetDim: 1024,
        totalDocs: 2,
        triggeredBy: "UnitTest",
      },
    })
    createdJobId = job.id
    const updatedJob = await prisma.embeddingReindexJob.update({
      where: { id: job.id },
      data: { status: "completed", processedDocs: 2, succeededDocs: 2, finishedAt: new Date() },
    })
    assert.equal(updatedJob.status, "completed")
    assert.equal(updatedJob.succeededDocs, 2)

    console.log("PASS: mixed-dimension pgvector search safety & reindex job schema verified")
  } finally {
    if (createdIds.length > 0) {
      await prisma.document.deleteMany({ where: { id: { in: createdIds } } })
    }
    if (createdJobId) {
      await prisma.embeddingReindexJob.deleteMany({ where: { id: createdJobId } })
    }
    await prisma.$disconnect()
  }
}

testDbSchemaAndMixedDimensions().catch((err) => {
  console.error(err)
  process.exit(1)
})

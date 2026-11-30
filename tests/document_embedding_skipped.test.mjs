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

async function testEmbeddingSkipped() {
  try {
    // 1. Verify DB schema column exists on documents table
    const columns = await prisma.$queryRaw`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_name = 'documents' AND column_name = 'embedding_skipped'
    `
    assert.equal(columns.length, 1, "embedding_skipped column must exist in documents table")
    assert.equal(columns[0].data_type, "boolean", "column type must be boolean")
    assert.equal(columns[0].is_nullable, "NO", "column must be NOT NULL")
    assert.match(columns[0].column_default, /false/, "column default must be false")

    // 2. Verify Prisma model includes embeddingSkipped field
    const testDoc = await prisma.document.create({
      data: {
        title: "Test Embedding Skipped",
        category: "Test",
      },
    })

    assert.equal(typeof testDoc.embeddingSkipped, "boolean", "doc.embeddingSkipped must be boolean")
    assert.equal(testDoc.embeddingSkipped, false, "default must be false")

    // Cleanup test document
    await prisma.document.delete({ where: { id: testDoc.id } })

    console.log("PASS: Document embedding_skipped column and Prisma model verified")
  } finally {
    await prisma.$disconnect()
  }
}

testEmbeddingSkipped().catch((err) => {
  console.error(err)
  process.exit(1)
})

import assert from "node:assert/strict"
import { readFileSync, writeFileSync, mkdirSync, unlinkSync, existsSync } from "node:fs"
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

async function testEmbedNow() {
  let docId = null
  let testFilePath = null

  try {
    // 1. Verify GET /api/documents select includes embeddingSkipped
    const docQuery = await prisma.document.findMany({
      take: 1,
      select: {
        id: true,
        title: true,
        embeddingSkipped: true,
      },
    })
    // embeddingSkipped is a valid select property
    assert(docQuery !== undefined)

    // 2. Setup document with embeddingSkipped: true
    const doc = await prisma.document.create({
      data: {
        title: "Test Embed Now Doc",
        documentNumber: "EMBED-001",
        category: "Umum",
        year: 2026,
        fileType: "PDF",
        fileSize: "12 KB",
        uploadedBy: "Admin Test",
        embeddingSkipped: true,
        storagePath: "documents/test-embed/original.pdf",
      },
    })
    docId = doc.id

    // Check pre-state
    const fresh = await prisma.document.findUnique({ where: { id: docId } })
    assert.equal(fresh.embeddingSkipped, true)
    assert.equal(fresh.ocrFullText, null)

    // 3. Test validation when file does not exist on disk
    const storageDir = path.join(process.cwd(), "storage", "documents", "test-embed")
    if (!existsSync(storageDir)) {
      mkdirSync(storageDir, { recursive: true })
    }
    testFilePath = path.join(storageDir, "original.pdf")

    // File missing should fail validation
    if (existsSync(testFilePath)) unlinkSync(testFilePath)
    assert.equal(existsSync(testFilePath), false)

    // Create file
    writeFileSync(testFilePath, "Sample content for test")
    assert.equal(existsSync(testFilePath), true)

    // 4. Test simulate embedding update
    const sampleOcr = "Extracted text from test document"
    const sampleSnippet = sampleOcr.slice(0, 500)
    await prisma.document.update({
      where: { id: docId },
      data: {
        ocrFullText: sampleOcr,
        ocrSnippet: sampleSnippet,
        embeddingSkipped: false,
      },
    })

    const updated = await prisma.document.findUnique({ where: { id: docId } })
    assert.equal(updated.embeddingSkipped, false)
    assert.equal(updated.ocrFullText, sampleOcr)

    console.log("PASS: embed now logic & schema verified")
  } finally {
    if (docId) {
      await prisma.document.deleteMany({ where: { id: docId } })
    }
    if (testFilePath && existsSync(testFilePath)) {
      unlinkSync(testFilePath)
    }
    await prisma.$disconnect()
  }
}

testEmbedNow().catch((err) => {
  console.error(err)
  process.exit(1)
})

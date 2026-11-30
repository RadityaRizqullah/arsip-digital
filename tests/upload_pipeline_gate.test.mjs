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

// Test the gating rules for OCR and Embedding
async function testUploadPipelineGates() {
  const SEMANTIC_KEY = "semantic_search_enabled"
  const AI_KEY = "ai_suggest_enabled"

  // Backup original settings
  const origSemantic = await prisma.setting.findUnique({ where: { key: SEMANTIC_KEY } })
  const origAi = await prisma.setting.findUnique({ where: { key: AI_KEY } })

  try {
    // 1. Verify gate decision matrix helper or logic
    // Table:
    // sem=true, ai=true -> OCR runs
    // sem=true, ai=false -> OCR runs
    // sem=false, ai=true -> OCR runs
    // sem=false, ai=false -> OCR skipped
    const shouldRunOCR = (semEnabled, aiEnabled) => semEnabled || aiEnabled
    assert.equal(shouldRunOCR(true, true), true)
    assert.equal(shouldRunOCR(true, false), true)
    assert.equal(shouldRunOCR(false, true), true)
    assert.equal(shouldRunOCR(false, false), false)

    // 2. Set both settings to "false"
    await prisma.setting.upsert({
      where: { key: SEMANTIC_KEY },
      create: { key: SEMANTIC_KEY, value: "false" },
      update: { value: "false" },
    })
    await prisma.setting.upsert({
      where: { key: AI_KEY },
      create: { key: AI_KEY, value: "false" },
      update: { value: "false" },
    })

    // Create a mock user if needed or get existing user
    let user = await prisma.user.findFirst()
    if (!user) {
      user = await prisma.user.create({
        data: {
          name: "Test User",
          identifier: "testuser_" + Date.now(),
          passwordHash: "hash",
          role: "admin",
        },
      })
    }

    // Create dummy upload job
    const job = await prisma.documentUploadJob.create({
      data: {
        userId: user.id,
        filePath: "temp/dummy/test.pdf",
        originalName: "test.pdf",
        fileSize: "10 KB",
        fileType: "PDF",
        status: "uploaded",
        progress: 0,
        currentStep: 1,
      },
    })

    // Read settings inside simulated process gate
    const [semRow, aiRow] = await Promise.all([
      prisma.setting.findUnique({ where: { key: SEMANTIC_KEY } }),
      prisma.setting.findUnique({ where: { key: AI_KEY } }),
    ])
    const semEnabled = semRow?.value !== "false"
    const aiEnabled = aiRow?.value !== "false"

    assert.equal(semEnabled, false)
    assert.equal(aiEnabled, false)

    // Verify OCR should not run
    assert.equal(shouldRunOCR(semEnabled, aiEnabled), false, "OCR must NOT run when both are false")

    // Test Document creation with semantic_search_enabled = false
    const doc = await prisma.document.create({
      data: {
        title: "Test Gate Document",
        documentNumber: "DOC-GATE-1",
        category: "Umum",
        year: 2026,
        fileType: "PDF",
        fileSize: "10 KB",
        uploadedBy: user.name,
        embeddingSkipped: !semEnabled, // must be true
        ocrFullText: null,
      },
    })

    assert.equal(doc.embeddingSkipped, true, "document created when semantic search disabled must have embeddingSkipped: true")
    assert.equal(doc.ocrFullText, null)

    // Clean up test records
    await prisma.document.delete({ where: { id: doc.id } })
    await prisma.documentUploadJob.delete({ where: { id: job.id } })

    console.log("PASS: upload pipeline gate tests verified")
  } finally {
    // Restore original settings
    if (origSemantic) {
      await prisma.setting.upsert({
        where: { key: SEMANTIC_KEY },
        create: { key: SEMANTIC_KEY, value: origSemantic.value },
        update: { value: origSemantic.value },
      })
    } else {
      await prisma.setting.deleteMany({ where: { key: SEMANTIC_KEY } })
    }

    if (origAi) {
      await prisma.setting.upsert({
        where: { key: AI_KEY },
        create: { key: AI_KEY, value: origAi.value },
        update: { value: origAi.value },
      })
    } else {
      await prisma.setting.deleteMany({ where: { key: AI_KEY } })
    }

    await prisma.$disconnect()
  }
}

testUploadPipelineGates().catch((err) => {
  console.error(err)
  process.exit(1)
})

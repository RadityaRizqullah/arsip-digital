import assert from "node:assert/strict"
import { readFileSync, readdirSync, existsSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.join(__dirname, "..")

function testGlossaryAndAdr() {
  // 1. GLOSSARY.md checks
  const glossaryPath = path.join(rootDir, "GLOSSARY.md")
  assert(existsSync(glossaryPath), "GLOSSARY.md must exist")
  const glossaryText = readFileSync(glossaryPath, "utf8")

  // Check Semantic Search updated
  assert(glossaryText.includes("## Semantic Search"), "GLOSSARY.md must have Semantic Search section")
  const semSearchSection = glossaryText.split("## Semantic Search")[1]?.split("---")[0] ?? ""
  assert(
    semSearchSection.toLowerCase().includes("disabled") || semSearchSection.toLowerCase().includes("toggle"),
    "Semantic Search entry must describe toggle/disabled behavior"
  )
  assert(
    semSearchSection.toLowerCase().includes("embed now"),
    "Semantic Search entry must mention Embed Now"
  )

  // Check Embedding Skipped entry
  assert(glossaryText.includes("## Embedding Skipped"), "GLOSSARY.md must have Embedding Skipped section")
  const embeddingSkippedSection = glossaryText.split("## Embedding Skipped")[1]?.split("---")[0] ?? ""
  assert(
    embeddingSkippedSection.includes("Document.embeddingSkipped: true") || embeddingSkippedSection.includes("embeddingSkipped: true"),
    "Embedding Skipped must contain domain definition"
  )

  // Check NO implementation details in GLOSSARY.md: no file paths, SQL statements, function names
  const forbiddenPatterns = [
    /route\.ts/i,
    /process\.cwd/i,
    /SELECT\s+/i,
    /UPDATE\s+documents/i,
    /generateEmbedding\(/i,
    /buildDocumentText\(/i,
    /runProcessing\(/i,
  ]
  for (const pat of forbiddenPatterns) {
    assert(!pat.test(glossaryText), `GLOSSARY.md must not contain implementation details matching ${pat}`)
  }

  // 2. ADR file checks
  const adrDir = path.join(rootDir, "docs", "adr")
  assert(existsSync(adrDir), "docs/adr directory must exist")
  const adrFiles = readdirSync(adrDir).filter((f) => f.includes("semantic-search-toggle"))
  assert(adrFiles.length > 0, "ADR file for semantic search toggle must exist in docs/adr/")

  const adrContent = readFileSync(path.join(adrDir, adrFiles[0]), "utf8")
  assert(adrContent.toLowerCase().includes("context"), "ADR must contain Context")
  assert(adrContent.toLowerCase().includes("decision"), "ADR must contain Decision")
  assert(adrContent.toLowerCase().includes("consequence"), "ADR must contain Consequences")
  assert(adrContent.toLowerCase().includes("backfill"), "ADR must cover decision on backfill queue")
  assert(adrContent.toLowerCase().includes("ocr"), "ADR must cover decision on OCR re-run")

  console.log("PASS: GLOSSARY and ADR checks verified")
}

testGlossaryAndAdr()

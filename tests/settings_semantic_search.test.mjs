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

async function testSemanticSearchSetting() {
  const SETTING_KEY = "semantic_search_enabled"

  try {
    // Save original setting if exists
    const original = await prisma.setting.findUnique({ where: { key: SETTING_KEY } })

    // Test absent/default logic
    await prisma.setting.deleteMany({ where: { key: SETTING_KEY } })
    const absentSetting = await prisma.setting.findUnique({ where: { key: SETTING_KEY } })
    assert.equal(absentSetting, null)
    // Client logic treats absent as enabled (safe default)
    const isEnabledDefault = absentSetting?.value !== "false"
    assert.equal(isEnabledDefault, true, "absent setting must default to enabled (true)")

    // Test toggle to false
    await prisma.setting.upsert({
      where: { key: SETTING_KEY },
      create: { key: SETTING_KEY, value: "false" },
      update: { value: "false" },
    })
    const disabledSetting = await prisma.setting.findUnique({ where: { key: SETTING_KEY } })
    assert.equal(disabledSetting?.value, "false")
    assert.equal(disabledSetting?.value !== "false", false)

    // Test toggle to true
    await prisma.setting.upsert({
      where: { key: SETTING_KEY },
      create: { key: SETTING_KEY, value: "true" },
      update: { value: "true" },
    })
    const enabledSetting = await prisma.setting.findUnique({ where: { key: SETTING_KEY } })
    assert.equal(enabledSetting?.value, "true")
    assert.equal(enabledSetting?.value !== "false", true)

    // Restore original
    if (original) {
      await prisma.setting.upsert({
        where: { key: SETTING_KEY },
        create: { key: SETTING_KEY, value: original.value },
        update: { value: original.value },
      })
    } else {
      await prisma.setting.deleteMany({ where: { key: SETTING_KEY } })
    }

    console.log("PASS: semantic_search_enabled setting read/write/default verified")
  } finally {
    await prisma.$disconnect()
  }
}

testSemanticSearchSetting().catch((err) => {
  console.error(err)
  process.exit(1)
})

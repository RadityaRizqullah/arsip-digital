import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { fileURLToPath } from "node:url"
import { PrismaClient } from "@prisma/client"

// ponytail: basic env loader for standalone seed execution; Prisma CLI handles env when run via prisma db seed
if (!process.env.DATABASE_URL) {
  const envPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.env")
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([^#=\s]+)\s*=\s*["']?(.*?)["']?\s*$/)
      if (m && !process.env[m[1]]) {
        process.env[m[1]] = m[2]
      }
    }
  }
}

const prisma = new PrismaClient()

export function hashPassword(password) {
  return crypto.createHash("sha256").update(password).digest("hex")
}

export const SEED_USERS = [
  {
    name: "Administrator",
    identifier: "admin",
    password: process.env.SEED_ADMIN_PASSWORD || "admin123",
    role: "admin",
    nip: "198501012010011001",
    email: "admin@durentiga.go.id",
    phone: "081234567890",
    department: "Tata Usaha",
    active: true,
  },
  {
    name: "Staff ASN",
    identifier: "asn",
    password: process.env.SEED_ASN_PASSWORD || "asn123",
    role: "asn",
    nip: "199002022015022002",
    email: "asn@durentiga.go.id",
    phone: "081234567891",
    department: "Pelayanan Umum",
    active: true,
  },
]

export async function seedUsers(client = prisma) {
  const results = []
  for (const user of SEED_USERS) {
    const { password, ...userData } = user
    const record = await client.user.upsert({
      where: { identifier: user.identifier },
      update: {},
      create: {
        ...userData,
        passwordHash: hashPassword(password),
      },
    })
    results.push(record)
  }
  return results
}

async function main() {
  // Used on every app start, so default accounts never come back once real users exist.
  if (process.argv.includes("--if-empty") && (await prisma.user.count()) > 0) return
  const users = await seedUsers(prisma)
  console.log("Database seeded successfully:")
  for (const u of users) {
    console.log(`  - [${u.role.toUpperCase()}] identifier: "${u.identifier}" (name: "${u.name}")`)
  }
}

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
if (isDirectRun) {
  main()
    .catch((err) => {
      if (err?.code === "P2021" || (err?.message && err.message.includes("does not exist"))) {
        console.error("Database tables not found. Run 'pnpm prisma migrate deploy' or 'pnpm prisma db push' first, then re-run seed.")
      } else {
        console.error("Failed to seed database:", err)
      }
      process.exit(1)
    })
    .finally(async () => {
      await prisma.$disconnect()
    })
}

import { Pool } from "pg"
import fs from "fs"
import path from "path"

declare global {
  var _pgPool: Pool | undefined
  var _pgMigrationPromise: Promise<void> | undefined
}

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not set")
  }
  return new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  })
}

const pool: Pool = globalThis._pgPool ?? createPool()

if (process.env.NODE_ENV !== "production") {
  globalThis._pgPool = pool
}

async function _migrate(): Promise<void> {
  const schemaPath = path.join(process.cwd(), "lib", "schema.sql")
  const schemaSql = fs.readFileSync(schemaPath, "utf-8")
  const client = await pool.connect()
  try {
    await client.query(schemaSql)
  } finally {
    client.release()
  }
}

export async function ensureSchema(): Promise<void> {
  if (!globalThis._pgMigrationPromise) {
    globalThis._pgMigrationPromise = _migrate().catch(() => {
      globalThis._pgMigrationPromise = undefined
    })
  }
  await globalThis._pgMigrationPromise
}

export default pool

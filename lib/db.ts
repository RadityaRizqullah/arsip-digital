import { PrismaClient, Prisma } from "@prisma/client"

declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined
}

/** One shared Prisma client prevents connection exhaustion during Next.js reloads. */
const prisma = globalThis.prisma ?? new PrismaClient()
if (process.env.NODE_ENV !== "production") globalThis.prisma = prisma

/**
 * Temporary query-result adapter for routes that use PostgreSQL-specific
 * pgvector or aggregate SQL. It is backed exclusively by Prisma's bound
 * raw query APIs; new CRUD code must use Prisma model delegates.
 */
type QueryResult<T = Record<string, unknown>> = { rows: T[]; rowCount: number }
async function query<T = Record<string, unknown>>(sql: string, values: unknown[] = []): Promise<QueryResult<T>> {
  const normalized = sql.trim().toUpperCase()
  if (/^(SELECT|WITH|INSERT[\s\S]*\bRETURNING\b|UPDATE[\s\S]*\bRETURNING\b|DELETE[\s\S]*\bRETURNING\b)/.test(normalized)) {
    const rows = await prisma.$queryRawUnsafe<T[]>(sql, ...values)
    return { rows, rowCount: rows.length }
  }
  const rowCount = await prisma.$executeRawUnsafe(sql, ...values)
  return { rows: [], rowCount }
}

const database = Object.assign(prisma, {
  query,
  connect: async () => ({ query, release: () => undefined }),
})

export default database
export { Prisma }

/** Schema lifecycle is owned by Prisma migrations (`prisma migrate deploy`). */
export async function ensureSchema(): Promise<void> {}

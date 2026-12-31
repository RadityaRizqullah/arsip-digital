import { PrismaClient, Prisma } from "@prisma/client"

declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined
}

/** One shared Prisma client prevents connection exhaustion during Next.js reloads. */
const prisma = globalThis.prisma ?? new PrismaClient()
if (process.env.NODE_ENV !== "production") globalThis.prisma = prisma

export default prisma
export { Prisma }

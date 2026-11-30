import assert from "node:assert/strict"
import crypto from "node:crypto"
import { SEED_USERS, hashPassword, seedUsers } from "../prisma/seed.mjs"

// 1. Password hashing matches auth.ts (crypto sha256 hex)
const expectedAdminHash = crypto.createHash("sha256").update("admin123").digest("hex")
assert.equal(hashPassword("admin123"), expectedAdminHash)

const expectedAsnHash = crypto.createHash("sha256").update("asn123").digest("hex")
assert.equal(hashPassword("asn123"), expectedAsnHash)

// 2. SEED_USERS contains admin and asn with required properties
const adminUser = SEED_USERS.find((u) => u.identifier === "admin")
const asnUser = SEED_USERS.find((u) => u.identifier === "asn")

assert.ok(adminUser, "admin user must be defined")
assert.equal(adminUser.role, "admin")
assert.equal(adminUser.active, true)
assert.ok(adminUser.name)

assert.ok(asnUser, "asn user must be defined")
assert.equal(asnUser.role, "asn")
assert.equal(asnUser.active, true)
assert.ok(asnUser.name)

// 3. Mock client test for seedUsers logic
const mockUpsertCalls = []
const mockClient = {
  user: {
    async upsert(args) {
      mockUpsertCalls.push(args)
      return { id: "mock-id-" + args.where.identifier, ...args.create }
    },
  },
}

const seeded = await seedUsers(mockClient)
assert.equal(seeded.length, 2)
assert.equal(mockUpsertCalls.length, 2)

const adminCall = mockUpsertCalls.find((c) => c.where.identifier === "admin")
assert.ok(adminCall)
assert.equal(adminCall.create.role, "admin")
assert.equal(adminCall.create.passwordHash, expectedAdminHash)

const asnCall = mockUpsertCalls.find((c) => c.where.identifier === "asn")
assert.ok(asnCall)
assert.equal(asnCall.create.role, "asn")
assert.equal(asnCall.create.passwordHash, expectedAsnHash)

console.log("tests/seed_users.test.mjs passed")

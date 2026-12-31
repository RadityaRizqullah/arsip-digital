import "./register-ts-alias.mjs"
import assert from "node:assert/strict"
import test from "node:test"

const { resumeStep } = await import("@/lib/upload-wizard")

test("a file that was only uploaded waits in step 1 for Mulai Scanning OCR", () => {
  assert.equal(resumeStep({ status: "uploaded", currentStep: 1 }), 1)
})

test("work the user already started resumes where it was", () => {
  for (const status of ["queued", "processing_ocr", "processing_ai", "failed"]) {
    assert.equal(resumeStep({ status, currentStep: 1 }), 2, status)
  }
  assert.equal(resumeStep({ status: "awaiting_review", currentStep: 3 }), 3)
  assert.equal(resumeStep({ status: "awaiting_review", currentStep: 4 }), 4)
})

test("an archived job starts a new upload", () => {
  assert.equal(resumeStep({ status: "completed", currentStep: 4 }), 1)
})

import assert from "node:assert"
import "../tests/register-ts-alias.mjs"

const { parseLLMResponse } = await import("./llm.ts")

// 1. Test standard non-streaming JSON response
const standardJson = JSON.stringify({
  id: "chatcmpl-123",
  choices: [
    {
      message: {
        role: "assistant",
        content: '{"title": "Surat Keterangan Domisili"}',
      },
    },
  ],
})
assert.strictEqual(
  parseLLMResponse(standardJson),
  '{"title": "Surat Keterangan Domisili"}'
)

// 2. Test Server-Sent Events (SSE) stream (the error reported by user)
const sseStream = `
data: {"id":"gen-1","choices":[{"index":0,"delta":{"role":"assistant","content":"{\\"title\\": \\""}}]}

data: {"id":"gen-1","choices":[{"index":0,"delta":{"content":"Surat Keterangan Domisili\\"}"}}]}

data: [DONE]
`
assert.strictEqual(
  parseLLMResponse(sseStream),
  '{"title": "Surat Keterangan Domisili"}'
)

// 3. Test SSE with reasoning delta fallback
const sseReasoning = `
data: {"id":"gen-2","choices":[{"index":0,"delta":{"reasoning":"{\\"title\\": \\"Surat Rekomendasi\\"}"}}]}

data: [DONE]
`
assert.strictEqual(
  parseLLMResponse(sseReasoning),
  '{"title": "Surat Rekomendasi"}'
)

// 4. Test non-streaming reasoning model fallback
const reasoningJson = JSON.stringify({
  id: "chatcmpl-456",
  choices: [
    {
      message: {
        role: "assistant",
        content: null,
        reasoning: '{"title": "Surat Pengantar"}',
      },
    },
  ],
})
assert.strictEqual(
  parseLLMResponse(reasoningJson),
  '{"title": "Surat Pengantar"}'
)

console.log("All parseLLMResponse tests passed successfully!")

import { describe, expect, it } from "vitest"

import { readJsonBody } from "./read-json-body"

describe("bounded JSON body reader", () => {
  it("parses a valid JSON request body", async () => {
    const request = new Request("https://example.test", {
      method: "POST",
      body: JSON.stringify({ prompt: "hello" }),
    })

    await expect(readJsonBody(request, 100)).resolves.toEqual({
      ok: true,
      value: { prompt: "hello" },
    })
  })

  it("rejects an oversized declared or streamed request body", async () => {
    const declaredLarge = new Request("https://example.test", {
      method: "POST",
      headers: { "content-length": "101" },
      body: "{}",
    })
    await expect(readJsonBody(declaredLarge, 100)).resolves.toEqual({
      ok: false,
      reason: "too-large",
    })

    const streamedLarge = new Request("https://example.test", {
      method: "POST",
      body: JSON.stringify({ prompt: "x".repeat(200) }),
    })
    await expect(readJsonBody(streamedLarge, 100)).resolves.toEqual({
      ok: false,
      reason: "too-large",
    })
  })

  it("rejects malformed JSON", async () => {
    const request = new Request("https://example.test", {
      method: "POST",
      body: "{",
    })

    await expect(readJsonBody(request, 100)).resolves.toEqual({
      ok: false,
      reason: "invalid",
    })
  })
})

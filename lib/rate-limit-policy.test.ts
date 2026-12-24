import { describe, expect, it } from "vitest"

import {
  decideRateLimit,
  isRateLimitPermissionError,
  rateLimitResponse,
} from "./rate-limit-policy"

describe("rate-limit policy", () => {
  it("allows only when every window succeeds", () => {
    expect(
      decideRateLimit(
        [
          { success: true, remaining: 12, reset: 10_000 },
          { success: true, remaining: 3, reset: 5_000 },
        ],
        1_000
      )
    ).toEqual({ allowed: true, remaining: 3, reset: 5_000 })
  })

  it("returns a retry delay for the longest rejected window", () => {
    const decision = decideRateLimit(
      [
        { success: false, remaining: 0, reset: 8_000 },
        { success: false, remaining: 0, reset: 21_500 },
      ],
      1_000
    )

    expect(decision).toMatchObject({
      allowed: false,
      status: 429,
      retryAfterSeconds: 21,
    })
    const response = rateLimitResponse(decision)
    expect(response?.status).toBe(429)
    expect(response?.headers.get("retry-after")).toBe("21")
    expect(response?.headers.get("cache-control")).toBe("no-store")
  })

  it("fails closed when Upstash's timeout response would otherwise pass", () => {
    const decision = decideRateLimit([
      {
        success: true,
        remaining: 0,
        reset: 0,
        reason: "timeout",
      },
    ])

    expect(decision).toMatchObject({
      allowed: false,
      status: 503,
      retryAfterSeconds: 5,
    })
    expect(rateLimitResponse(decision)?.status).toBe(503)
  })

  it("rejects an empty set of checks instead of allowing by default", () => {
    expect(() => decideRateLimit([])).toThrow(
      "At least one rate-limit response is required."
    )
  })

  it("recognizes missing Redis write or script permissions", () => {
    expect(
      isRateLimitPermissionError(
        new Error("NOPERM user cannot run the 'evalsha' command")
      )
    ).toBe(true)
    expect(
      isRateLimitPermissionError(
        new Error("NOPERM cannot run INCR or EXPIRE")
      )
    ).toBe(true)
    expect(isRateLimitPermissionError(new Error("fetch failed"))).toBe(false)
    expect(isRateLimitPermissionError("NOPERM EVALSHA")).toBe(false)
  })
})

type RateLimitResponseLike = {
  success: boolean
  remaining: number
  reset: number
  reason?: string
}

export type RateLimitDecision =
  | { allowed: true; remaining: number; reset: number }
  | {
      allowed: false
      status: 429 | 503
      retryAfterSeconds: number
      message: string
    }

export function isRateLimitPermissionError(error: unknown): boolean {
  return (
    error instanceof Error &&
    /NOPERM/i.test(error.message) &&
    /\b(?:evalsha|eval|incr|expire|exec)\b/i.test(error.message)
  )
}

export function decideRateLimit(
  responses: readonly RateLimitResponseLike[],
  now = Date.now()
): RateLimitDecision {
  if (responses.length === 0) {
    throw new Error("At least one rate-limit response is required.")
  }

  if (responses.some((response) => response.reason === "timeout")) {
    return {
      allowed: false,
      status: 503,
      retryAfterSeconds: 5,
      message: "Rate limiting is temporarily unavailable. Try again shortly.",
    }
  }

  const rejected = responses.filter((response) => !response.success)
  if (rejected.length > 0) {
    const reset = Math.max(...rejected.map((response) => response.reset))
    return {
      allowed: false,
      status: 429,
      retryAfterSeconds: Math.max(1, Math.ceil((reset - now) / 1_000)),
      message: "Request limit reached. Wait before trying again.",
    }
  }

  return {
    allowed: true,
    remaining: Math.min(...responses.map((response) => response.remaining)),
    reset: Math.min(...responses.map((response) => response.reset)),
  }
}

export function rateLimitResponse(
  decision: RateLimitDecision
): Response | null {
  if (decision.allowed) return null

  return Response.json(
    { error: decision.message },
    {
      status: decision.status,
      headers: {
        "Cache-Control": "no-store",
        "Retry-After": String(decision.retryAfterSeconds),
      },
    }
  )
}

import "server-only"

import { Ratelimit } from "@upstash/ratelimit"
import { Redis } from "@upstash/redis"

import {
  getRateLimitFor,
  type PlanId,
  type RateLimitEndpoint,
} from "@/lib/plans"
import {
  decideRateLimit,
  isRateLimitPermissionError,
  type RateLimitDecision,
} from "@/lib/rate-limit-policy"

export { rateLimitResponse } from "@/lib/rate-limit-policy"

export async function checkUserRateLimit(
  userId: string,
  plan: PlanId,
  endpoint: RateLimitEndpoint
): Promise<RateLimitDecision> {
  const redisUrl =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL
  const redisToken =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN
  if (!redisUrl || !redisToken) {
    console.error("Upstash rate limiting is not configured.")
    return {
      allowed: false,
      status: 503,
      retryAfterSeconds: 5,
      message:
        "Rate limiting is not configured. Contact the site administrator.",
    }
  }

  try {
    const redis = Redis.fromEnv()
    const responses = await Promise.all(
      getRateLimitFor(plan, endpoint).map(({ requests, window }) =>
        new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(requests, window),
          prefix: `vertix:${endpoint}:${window.replaceAll(" ", "")}`,
          timeout: 1_500,
        }).limit(userId)
      )
    )

    const decision = decideRateLimit(responses)
    if (!decision.allowed && decision.status === 503) {
      console.error("Upstash rate-limit request timed out.")
    }
    return decision
  } catch (error) {
    if (isRateLimitPermissionError(error)) {
      console.error(
        "Upstash Redis denied rate-limit commands. Configure a read/write REST token with EVALSHA permission."
      )
      return {
        allowed: false,
        status: 503,
        retryAfterSeconds: 5,
        message:
          "Upstash Redis denied rate-limit commands. Set UPSTASH_REDIS_REST_TOKEN to the database's read/write token with EVALSHA permission, then restart the app.",
      }
    }

    console.error(
      "Upstash rate-limit request failed.",
      error instanceof Error ? error.name : "Unknown error"
    )
    return {
      allowed: false,
      status: 503,
      retryAfterSeconds: 5,
      message: "Rate limiting is temporarily unavailable. Try again shortly.",
    }
  }
}

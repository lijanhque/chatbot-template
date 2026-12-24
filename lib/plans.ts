export const PLAN_IDS = ["free", "pro", "max"] as const

export type PlanId = (typeof PLAN_IDS)[number]
export type PaidPlanId = Exclude<PlanId, "free">
export type RateLimitEndpoint = "chat" | "suggestions" | "checkout"

export const PLAN_CONFIG = {
  free: {
    name: "Free",
    priceCents: 0,
    currency: "usd",
    dailyTokenLimit: 100_000,
    dailyConversationLimit: 20,
    requestsPerFiveHours: 15,
    requestsPerMinute: 6,
    suggestionsPerMinute: 5,
    checkoutAttemptsPerMinute: 3,
    features: { agentMode: false, plugins: false },
  },
  pro: {
    name: "Pro",
    priceCents: 1_000,
    currency: "usd",
    dailyTokenLimit: 300_000,
    dailyConversationLimit: 75,
    requestsPerFiveHours: 45,
    requestsPerMinute: 20,
    suggestionsPerMinute: 10,
    checkoutAttemptsPerMinute: 3,
    features: { agentMode: true, plugins: true },
  },
  max: {
    name: "Max",
    priceCents: 5_000,
    currency: "usd",
    dailyTokenLimit: 1_500_000,
    dailyConversationLimit: 300,
    requestsPerFiveHours: 225,
    requestsPerMinute: 40,
    suggestionsPerMinute: 20,
    checkoutAttemptsPerMinute: 3,
    features: { agentMode: true, plugins: true },
  },
} as const

export function isPlanId(value: string): value is PlanId {
  return PLAN_IDS.some((planId) => planId === value)
}

export function isPaidPlanId(value: string): value is PaidPlanId {
  return value === "pro" || value === "max"
}

export function resolveCurrentPlan(
  subscription:
    | {
        plan: string
        provider: string
        status: string
        currentPeriodEnd: Date | null
      }
    | undefined,
  now = new Date()
): PlanId {
  if (
    !subscription ||
    subscription.provider !== "stripe" ||
    subscription.status !== "active" ||
    !subscription.currentPeriodEnd ||
    subscription.currentPeriodEnd <= now ||
    !isPaidPlanId(subscription.plan)
  ) {
    return "free"
  }

  return subscription.plan
}

export function getRateLimitFor(plan: PlanId, endpoint: RateLimitEndpoint) {
  const limits = PLAN_CONFIG[plan]

  switch (endpoint) {
    case "chat":
      return [
        { requests: limits.requestsPerFiveHours, window: "5 h" },
        { requests: limits.requestsPerMinute, window: "1 m" },
      ] as const
    case "suggestions":
      return [{ requests: limits.suggestionsPerMinute, window: "1 m" }] as const
    case "checkout":
      return [
        { requests: limits.checkoutAttemptsPerMinute, window: "1 m" },
      ] as const
  }
}

export function getTokenOutputBudget(
  tokensUsed: number,
  reservedTokens: number,
  dailyTokenLimit: number,
  estimatedInputTokens: number,
  maxOutputTokens: number
) {
  const availableForOutput =
    dailyTokenLimit - tokensUsed - reservedTokens - estimatedInputTokens

  return availableForOutput < 1
    ? null
    : Math.min(maxOutputTokens, availableForOutput)
}

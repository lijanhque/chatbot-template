import { describe, expect, it } from "vitest"

import {
  getRateLimitFor,
  getTokenOutputBudget,
  PLAN_CONFIG,
  resolveCurrentPlan,
} from "./plans"

describe("plan entitlements and quotas", () => {
  it("keeps Agent mode and plugins exclusive to paid plans", () => {
    expect(PLAN_CONFIG.free.features).toEqual({
      agentMode: false,
      plugins: false,
    })
    expect(PLAN_CONFIG.pro.features).toEqual({
      agentMode: true,
      plugins: true,
    })
    expect(PLAN_CONFIG.max.features).toEqual({
      agentMode: true,
      plugins: true,
    })
  })

  it("uses the documented tier limits for all protected endpoints", () => {
    expect(getRateLimitFor("free", "chat")).toEqual([
      { requests: 15, window: "5 h" },
      { requests: 6, window: "1 m" },
    ])
    expect(getRateLimitFor("pro", "chat")).toEqual([
      { requests: 45, window: "5 h" },
      { requests: 20, window: "1 m" },
    ])
    expect(getRateLimitFor("max", "chat")).toEqual([
      { requests: 225, window: "5 h" },
      { requests: 40, window: "1 m" },
    ])
    expect(getRateLimitFor("free", "suggestions")).toEqual([
      { requests: 5, window: "1 m" },
    ])
    expect(getRateLimitFor("pro", "suggestions")).toEqual([
      { requests: 10, window: "1 m" },
    ])
    expect(getRateLimitFor("max", "suggestions")).toEqual([
      { requests: 20, window: "1 m" },
    ])
  })

  it("grants a paid plan only for an active, unexpired Stripe subscription", () => {
    const currentPeriodEnd = new Date("2030-02-01T00:00:00.000Z")
    const subscription = {
      plan: "pro",
      provider: "stripe",
      status: "active",
      currentPeriodEnd,
    }

    expect(
      resolveCurrentPlan(subscription, new Date("2030-01-31T23:59:59.000Z"))
    ).toBe("pro")
    expect(resolveCurrentPlan(subscription, currentPeriodEnd)).toBe("free")
    expect(
      resolveCurrentPlan(
        { ...subscription, status: "past_due" },
        new Date("2030-01-01T00:00:00.000Z")
      )
    ).toBe("free")
    expect(
      resolveCurrentPlan(
        { ...subscription, provider: "internal" },
        new Date("2030-01-01T00:00:00.000Z")
      )
    ).toBe("free")
  })

  it("reserves only the remaining daily output budget", () => {
    expect(getTokenOutputBudget(100, 50, 1_000, 200, 800)).toBe(650)
    expect(getTokenOutputBudget(100, 50, 1_000, 200, 100)).toBe(100)
    expect(getTokenOutputBudget(800, 100, 1_000, 101, 100)).toBeNull()
  })
})

import { describe, expect, it } from "vitest"

import {
  evaluateCheckoutSession,
  resolveSubscriptionPricePlan,
} from "./stripe-checkout-policy"

const validSession = {
  clientReferenceId: "user-1",
  metadataUserId: "user-1",
  metadataPlan: "pro",
  mode: "subscription",
  status: "complete",
  paymentStatus: "paid",
  subscriptionUserId: "user-1",
  subscriptionPlan: "pro",
  subscriptionStatus: "active",
  subscriptionPricePlan: "pro",
} as const

describe("Stripe Checkout verification policy", () => {
  it("verifies a completed, paid subscription tied to the signed-in user", () => {
    expect(evaluateCheckoutSession(validSession, "user-1")).toEqual({
      status: "verified",
      plan: "pro",
    })
  })

  describe("Stripe inline subscription price verification", () => {
    const monthlyPro = {
      currency: "usd",
      unitAmount: 1_000,
      recurringInterval: "month",
      recurringIntervalCount: 1,
    }

    it("matches inline monthly prices to the plan catalog", () => {
      expect(resolveSubscriptionPricePlan("pro", [monthlyPro])).toBe("pro")
    })

    it("rejects prices that do not match the plan amount or interval", () => {
      expect(
        resolveSubscriptionPricePlan("pro", [
          { ...monthlyPro, unitAmount: 4_000 },
        ])
      ).toBeNull()
      expect(
        resolveSubscriptionPricePlan("pro", [
          { ...monthlyPro, recurringInterval: "year" },
        ])
      ).toBeNull()
    })
  })

  it("rejects a session or subscription belonging to another user", () => {
    expect(evaluateCheckoutSession(validSession, "user-2")).toEqual({
      status: "invalid",
    })
    expect(
      evaluateCheckoutSession(
        { ...validSession, subscriptionUserId: "user-2" },
        "user-1"
      )
    ).toEqual({ status: "invalid" })
  })

  it("does not verify an unpaid or incorrectly priced subscription", () => {
    expect(
      evaluateCheckoutSession(
        {
          ...validSession,
          paymentStatus: "unpaid",
          subscriptionStatus: "incomplete",
        },
        "user-1"
      )
    ).toEqual({ status: "pending", plan: "pro" })
    expect(
      evaluateCheckoutSession(
        { ...validSession, subscriptionPricePlan: "max" },
        "user-1"
      )
    ).toEqual({ status: "invalid" })
  })
})

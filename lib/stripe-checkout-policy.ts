import { isPaidPlanId, PLAN_CONFIG, type PaidPlanId } from "./plans"

type SubscriptionPriceFacts = {
  currency: string
  unitAmount: number | null
  recurringInterval: string | null
  recurringIntervalCount: number | null
}

export function resolveSubscriptionPricePlan(
  metadataPlan: string | null,
  prices: SubscriptionPriceFacts[]
): PaidPlanId | null {
  if (!metadataPlan || !isPaidPlanId(metadataPlan)) return null

  const plan = PLAN_CONFIG[metadataPlan]
  return prices.some(
    (price) =>
      price.currency === plan.currency &&
      price.unitAmount === plan.priceCents &&
      price.recurringInterval === "month" &&
      price.recurringIntervalCount === 1
  )
    ? metadataPlan
    : null
}

type CheckoutSessionFacts = {
  clientReferenceId: string | null
  metadataUserId: string | null
  metadataPlan: string | null
  mode: string
  status: string | null
  paymentStatus: string
  subscriptionUserId: string | null
  subscriptionPlan: string | null
  subscriptionStatus: string | null
  subscriptionPricePlan: PaidPlanId | null
}

export type CheckoutSessionDecision =
  | { status: "invalid" }
  | { status: "pending"; plan: PaidPlanId }
  | { status: "verified"; plan: PaidPlanId }

export function evaluateCheckoutSession(
  facts: CheckoutSessionFacts,
  expectedUserId: string
): CheckoutSessionDecision {
  const plan = facts.metadataPlan
  if (!plan || !isPaidPlanId(plan)) {
    return { status: "invalid" }
  }

  if (
    facts.clientReferenceId !== expectedUserId ||
    facts.metadataUserId !== expectedUserId ||
    facts.subscriptionUserId !== expectedUserId ||
    facts.subscriptionPlan !== plan ||
    facts.subscriptionPricePlan !== plan ||
    facts.mode !== "subscription"
  ) {
    return { status: "invalid" }
  }

  if (facts.status !== "complete") {
    return { status: "invalid" }
  }

  if (
    facts.paymentStatus === "unpaid" ||
    facts.subscriptionStatus === "incomplete"
  ) {
    return { status: "pending", plan }
  }

  if (
    !["paid", "no_payment_required"].includes(facts.paymentStatus) ||
    !["active", "trialing"].includes(facts.subscriptionStatus ?? "")
  ) {
    return { status: "invalid" }
  }

  return { status: "verified", plan }
}

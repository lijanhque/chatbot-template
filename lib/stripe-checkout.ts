import "server-only"

import { and, eq, isNull, ne, or } from "drizzle-orm"
import type Stripe from "stripe"

import { db } from "@/db"
import { subscriptions } from "@/db/schema"
import { getAccountPlan, getStripeCustomerId } from "@/lib/account"
import {
  evaluateCheckoutSession,
  resolveSubscriptionPricePlan,
} from "@/lib/stripe-checkout-policy"
import { getStripeClient } from "@/lib/stripe"

export type CheckoutVerification =
  | { status: "verified"; plan: "pro" | "max"; activated: boolean }
  | { status: "pending"; plan: "pro" | "max" }
  | { status: "error"; message: string }

async function persistVerifiedSubscription(
  userId: string,
  plan: "pro" | "max",
  subscription: Stripe.Subscription,
  item: Stripe.SubscriptionItem
) {
  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id
  const now = new Date()

  await db.transaction(async (tx) => {
    if (subscription.status === "active") {
      await tx
        .update(subscriptions)
        .set({ status: "superseded", updatedAt: now })
        .where(
          and(
            eq(subscriptions.userId, userId),
            eq(subscriptions.status, "active"),
            or(
              isNull(subscriptions.providerSubscriptionId),
              ne(subscriptions.providerSubscriptionId, subscription.id)
            )
          )
        )
    }

    await tx
      .insert(subscriptions)
      .values({
        userId,
        plan,
        status: subscription.status,
        provider: "stripe",
        providerCustomerId: customerId,
        providerSubscriptionId: subscription.id,
        stripePriceId: item.price.id,
        currentPeriodStart: new Date(item.current_period_start * 1_000),
        currentPeriodEnd: new Date(item.current_period_end * 1_000),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
      })
      .onConflictDoUpdate({
        target: [subscriptions.provider, subscriptions.providerSubscriptionId],
        set: {
          plan,
          status: subscription.status,
          providerCustomerId: customerId,
          stripePriceId: item.price.id,
          currentPeriodStart: new Date(item.current_period_start * 1_000),
          currentPeriodEnd: new Date(item.current_period_end * 1_000),
          cancelAtPeriodEnd: subscription.cancel_at_period_end,
          updatedAt: now,
        },
      })
  })
}

export async function verifyCheckoutSession(
  sessionId: string,
  userId: string
): Promise<CheckoutVerification> {
  if (!sessionId.startsWith("cs_") || sessionId.length > 255) {
    return {
      status: "error",
      message: "This checkout link is missing a valid session.",
    }
  }

  let stripe: ReturnType<typeof getStripeClient>
  try {
    stripe = getStripeClient()
  } catch (error) {
    console.error(
      "Stripe is not configured for Checkout verification.",
      error instanceof Error ? error.name : "Unknown error"
    )
    return {
      status: "error",
      message:
        "We could not verify this payment right now. Refresh to try again.",
    }
  }

  const expectedCustomerId = await getStripeCustomerId(userId)
  let session: Stripe.Checkout.Session
  let subscription: Stripe.Subscription

  try {
    session = await stripe.checkout.sessions.retrieve(sessionId)
    if (!session.subscription) {
      return {
        status: "error",
        message: "This checkout session does not include a subscription.",
      }
    }

    subscription =
      typeof session.subscription === "string"
        ? await stripe.subscriptions.retrieve(session.subscription)
        : session.subscription
  } catch (error) {
    console.error(
      "Unable to verify Stripe Checkout Session.",
      error instanceof Error ? error.name : "Unknown error"
    )
    return {
      status: "error",
      message:
        "We could not verify this payment right now. Refresh to try again.",
    }
  }

  if (
    (expectedCustomerId && session.customer !== expectedCustomerId) ||
    !session.subscription
  ) {
    return {
      status: "error",
      message: "This checkout session could not be matched to your account.",
    }
  }

  const subscriptionItems = subscription.items.data.map((item) => ({
    item,
    price: {
      currency: item.price.currency,
      unitAmount: item.price.unit_amount,
      recurringInterval: item.price.recurring?.interval ?? null,
      recurringIntervalCount: item.price.recurring?.interval_count ?? null,
    },
  }))
  const subscriptionPricePlan = resolveSubscriptionPricePlan(
    subscription.metadata.plan ?? null,
    subscriptionItems.map(({ price }) => price)
  )
  const matchingItem = subscriptionItems.find(
    ({ price }) =>
      resolveSubscriptionPricePlan(subscription.metadata.plan ?? null, [
        price,
      ]) === subscriptionPricePlan && subscriptionPricePlan !== null
  )
  const decision = evaluateCheckoutSession(
    {
      clientReferenceId: session.client_reference_id,
      metadataUserId: session.metadata?.userId ?? null,
      metadataPlan: session.metadata?.plan ?? null,
      mode: session.mode,
      status: session.status,
      paymentStatus: session.payment_status,
      subscriptionUserId: subscription.metadata.userId ?? null,
      subscriptionPlan: subscription.metadata.plan ?? null,
      subscriptionStatus: subscription.status,
      subscriptionPricePlan,
    },
    userId
  )

  if (decision.status === "invalid") {
    return {
      status: "error",
      message:
        "Stripe could not confirm an active subscription for this checkout.",
    }
  }

  if (decision.status === "pending") {
    return decision
  }

  if (!matchingItem) {
    return {
      status: "error",
      message: "This subscription does not contain a valid plan price.",
    }
  }

  try {
    await persistVerifiedSubscription(
      userId,
      decision.plan,
      subscription,
      matchingItem.item
    )
  } catch (error) {
    console.error(
      "Unable to activate verified Stripe subscription.",
      error instanceof Error ? error.name : "Unknown error"
    )
    return {
      status: "error",
      message:
        "Payment was confirmed, but the plan could not be activated. Contact support.",
    }
  }

  const activated = (await getAccountPlan(userId)) === decision.plan
  return { status: "verified", plan: decision.plan, activated }
}

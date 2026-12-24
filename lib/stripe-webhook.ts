import "server-only"

import { and, desc, eq, isNull, ne, or, sql } from "drizzle-orm"
import type Stripe from "stripe"

import { db } from "@/db"
import { stripeWebhookEvents, subscriptions, user } from "@/db/schema"
import { resolveSubscriptionPricePlan } from "@/lib/stripe-checkout-policy"

export async function recordStripeEvent(
  event: Stripe.Event,
  subscription?: Stripe.Subscription,
  userIdOverride?: string
) {
  return db.transaction(async (tx) => {
    const [recordedEvent] = await tx
      .insert(stripeWebhookEvents)
      .values({ id: event.id, type: event.type })
      .onConflictDoNothing()
      .returning({ id: stripeWebhookEvents.id })

    if (!recordedEvent || !subscription) return

    const [existingSubscription] = await tx
      .select({
        userId: subscriptions.userId,
        providerEventCreatedAt: subscriptions.providerEventCreatedAt,
      })
      .from(subscriptions)
      .where(
        and(
          eq(subscriptions.provider, "stripe"),
          eq(subscriptions.providerSubscriptionId, subscription.id)
        )
      )
      .limit(1)

    if (
      existingSubscription?.providerEventCreatedAt !== null &&
      existingSubscription?.providerEventCreatedAt !== undefined &&
      existingSubscription.providerEventCreatedAt > event.created
    ) {
      return
    }

    const ownerId =
      existingSubscription?.userId ??
      userIdOverride ??
      subscription.metadata.userId
    if (!ownerId) return

    const [owner] = await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, ownerId))
      .limit(1)
    if (!owner) return

    const item = subscription.items.data[0]
    const priceId = item?.price.id ?? null
    const plan =
      resolveSubscriptionPricePlan(
        subscription.metadata.plan ?? null,
        subscription.items.data.map((subscriptionItem) => ({
          currency: subscriptionItem.price.currency,
          unitAmount: subscriptionItem.price.unit_amount,
          recurringInterval: subscriptionItem.price.recurring?.interval ?? null,
          recurringIntervalCount:
            subscriptionItem.price.recurring?.interval_count ?? null,
        }))
      ) ?? "free"
    const customerId =
      typeof subscription.customer === "string"
        ? subscription.customer
        : subscription.customer?.id

    let status = subscription.status
    if (subscription.status === "active") {
      const [otherActiveSubscription] = await tx
        .select({
          id: subscriptions.id,
          providerEventCreatedAt: subscriptions.providerEventCreatedAt,
        })
        .from(subscriptions)
        .where(
          and(
            eq(subscriptions.userId, ownerId),
            eq(subscriptions.status, "active"),
            or(
              isNull(subscriptions.providerSubscriptionId),
              ne(subscriptions.providerSubscriptionId, subscription.id)
            )
          )
        )
        .orderBy(desc(subscriptions.providerEventCreatedAt))
        .limit(1)

      if (
        otherActiveSubscription?.providerEventCreatedAt !== null &&
        otherActiveSubscription?.providerEventCreatedAt !== undefined &&
        otherActiveSubscription.providerEventCreatedAt > event.created
      ) {
        status = "superseded"
      } else {
        await tx
          .update(subscriptions)
          .set({ status: "superseded", updatedAt: new Date() })
          .where(
            and(
              eq(subscriptions.userId, ownerId),
              eq(subscriptions.status, "active"),
              or(
                isNull(subscriptions.providerSubscriptionId),
                ne(subscriptions.providerSubscriptionId, subscription.id)
              )
            )
          )
      }
    }

    const values = {
      userId: ownerId,
      plan,
      status,
      provider: "stripe",
      providerCustomerId: customerId ?? null,
      providerSubscriptionId: subscription.id,
      stripePriceId: priceId,
      providerEventCreatedAt: event.created,
      currentPeriodStart: item
        ? new Date(item.current_period_start * 1_000)
        : null,
      currentPeriodEnd: item ? new Date(item.current_period_end * 1_000) : null,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
    }

    await tx
      .insert(subscriptions)
      .values(values)
      .onConflictDoUpdate({
        target: [subscriptions.provider, subscriptions.providerSubscriptionId],
        set: {
          plan: values.plan,
          status: values.status,
          providerCustomerId: values.providerCustomerId,
          stripePriceId: values.stripePriceId,
          providerEventCreatedAt: values.providerEventCreatedAt,
          currentPeriodStart: values.currentPeriodStart,
          currentPeriodEnd: values.currentPeriodEnd,
          cancelAtPeriodEnd: values.cancelAtPeriodEnd,
          updatedAt: new Date(),
        },
        setWhere: sql`coalesce(${subscriptions.providerEventCreatedAt}, 0) <= ${event.created}`,
      })
  })
}

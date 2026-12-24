import type Stripe from "stripe"

import { getStripeClient } from "@/lib/stripe"
import { recordStripeEvent } from "@/lib/stripe-webhook"

export const runtime = "nodejs"

const subscriptionEvents = new Set([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
])

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!secret || !process.env.STRIPE_SECRET_KEY) {
    return Response.json(
      { error: "Stripe webhook is not configured." },
      { status: 503 }
    )
  }

  const signature = request.headers.get("stripe-signature")
  if (!signature) {
    return Response.json(
      { error: "Missing Stripe signature." },
      { status: 400 }
    )
  }

  let event: Stripe.Event
  try {
    event = getStripeClient().webhooks.constructEvent(
      await request.text(),
      signature,
      secret
    )
  } catch (error) {
    console.error(
      "Stripe webhook signature verification failed.",
      error instanceof Error ? error.name : "Unknown error"
    )
    return Response.json(
      { error: "Invalid Stripe signature." },
      { status: 400 }
    )
  }

  try {
    let subscription: Stripe.Subscription | undefined
    let userIdOverride: string | undefined

    if (subscriptionEvents.has(event.type)) {
      subscription = event.data.object as Stripe.Subscription
    } else if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      const checkout = event.data.object as Stripe.Checkout.Session
      const subscriptionId =
        typeof checkout.subscription === "string"
          ? checkout.subscription
          : checkout.subscription?.id

      if (checkout.mode === "subscription" && subscriptionId) {
        subscription =
          await getStripeClient().subscriptions.retrieve(subscriptionId)
        userIdOverride =
          typeof checkout.metadata?.userId === "string"
            ? checkout.metadata.userId
            : undefined
      }
    }

    await recordStripeEvent(event, subscription, userIdOverride)
    return Response.json({ received: true })
  } catch (error) {
    console.error("Stripe webhook event processing failed.", {
      eventId: event.id,
      eventType: event.type,
      errorName: error instanceof Error ? error.name : "Unknown error",
    })
    return Response.json(
      { error: "Stripe webhook processing failed." },
      { status: 500 }
    )
  }
}

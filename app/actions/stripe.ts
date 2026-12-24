"use server"

import { headers } from "next/headers"
import { z } from "zod"

import {
  getAccountPlan,
  getStripeCustomerId,
  hasManageableStripeSubscription,
} from "@/lib/account"
import { checkUserRateLimit } from "@/lib/rate-limit"
import { PLAN_CONFIG } from "@/lib/plans"
import {
  getAppUrl,
  getStripeClient,
  isStripeCheckoutConfigured,
} from "@/lib/stripe"
import { getSession } from "@/lib/session"

type ActionError = { success: false; error: string }
type CheckoutActionResult =
  { success: true; clientSecret: string; sessionId: string } | ActionError
type BillingPortalActionResult = { success: true; url: string } | ActionError

const paidPlanSchema = z.enum(["pro", "max"])

export async function startCheckoutSession(
  planValue: string
): Promise<CheckoutActionResult> {
  const parsedPlan = paidPlanSchema.safeParse(planValue)
  if (!parsedPlan.success) {
    return { success: false, error: "Choose a valid subscription plan." }
  }

  const session = await getSession(await headers())
  if (!session) {
    return { success: false, error: "Sign in before choosing a subscription." }
  }

  const plan = parsedPlan.data
  const [currentPlan, existingSubscription] = await Promise.all([
    getAccountPlan(session.user.id),
    hasManageableStripeSubscription(session.user.id),
  ])
  if (currentPlan !== "free" || existingSubscription) {
    return {
      success: false,
      error: "You already have a subscription. Manage it from Settings.",
    }
  }

  const rateLimit = await checkUserRateLimit(
    session.user.id,
    currentPlan,
    "checkout"
  )
  if (!rateLimit.allowed) {
    return { success: false, error: rateLimit.message }
  }

  if (!isStripeCheckoutConfigured()) {
    return {
      success: false,
      error:
        "Stripe billing is not fully configured. Contact the site administrator.",
    }
  }

  try {
    const stripe = getStripeClient()
    const customerId = await getStripeCustomerId(session.user.id)
    const planConfig = PLAN_CONFIG[plan]

    const checkout = await stripe.checkout.sessions.create(
      {
        ui_mode: "embedded_page",
        redirect_on_completion: "if_required",
        return_url: getAppUrl(
          "/billing/success?session_id={CHECKOUT_SESSION_ID}"
        ),
        line_items: [
          {
            price_data: {
              currency: planConfig.currency,
              product_data: { name: `Vertix ${planConfig.name}` },
              unit_amount: planConfig.priceCents,
              recurring: { interval: "month", interval_count: 1 },
            },
            quantity: 1,
          },
        ],
        mode: "subscription",
        client_reference_id: session.user.id,
        ...(customerId
          ? { customer: customerId }
          : { customer_email: session.user.email }),
        metadata: { userId: session.user.id, plan },
        subscription_data: {
          metadata: { userId: session.user.id, plan },
        },
      },
      {
        idempotencyKey: `vertix-checkout-${session.user.id}-${plan}-${Math.floor(Date.now() / 60_000)}`,
      }
    )

    if (!checkout.client_secret) {
      console.error(
        "Stripe created an embedded Checkout Session without a client secret."
      )
      return {
        success: false,
        error: "Stripe could not start checkout. Try again later.",
      }
    }

    return {
      success: true,
      clientSecret: checkout.client_secret,
      sessionId: checkout.id,
    }
  } catch (error) {
    console.error(
      "Unable to create Stripe Checkout Session.",
      error instanceof Error ? error.name : "Unknown error"
    )
    return {
      success: false,
      error: "Unable to start checkout. Try again later.",
    }
  }
}

export async function startBillingPortalSession(): Promise<BillingPortalActionResult> {
  const session = await getSession(await headers())
  if (!session) {
    return { success: false, error: "Sign in before managing billing." }
  }

  const [plan, customerId] = await Promise.all([
    getAccountPlan(session.user.id),
    getStripeCustomerId(session.user.id),
  ])
  if (!customerId) {
    return {
      success: false,
      error: "No Stripe billing account is linked to this user.",
    }
  }

  const rateLimit = await checkUserRateLimit(session.user.id, plan, "checkout")
  if (!rateLimit.allowed) {
    return { success: false, error: rateLimit.message }
  }

  if (!process.env.STRIPE_SECRET_KEY || !process.env.BETTER_AUTH_URL) {
    return {
      success: false,
      error:
        "Stripe billing is not configured. Contact the site administrator.",
    }
  }

  try {
    const portal = await getStripeClient().billingPortal.sessions.create({
      customer: customerId,
      return_url: getAppUrl("/settings"),
    })
    return { success: true, url: portal.url }
  } catch (error) {
    console.error(
      "Unable to create Stripe Billing Portal Session.",
      error instanceof Error ? error.name : "Unknown error"
    )
    return {
      success: false,
      error: "Unable to open billing settings. Try again later.",
    }
  }
}

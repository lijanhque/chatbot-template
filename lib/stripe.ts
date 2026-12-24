import "server-only"

import Stripe from "stripe"

let stripeClient: Stripe | undefined

export function getStripeClient() {
  const secretKey = process.env.STRIPE_SECRET_KEY
  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY is not configured.")
  }

  stripeClient ??= new Stripe(secretKey)
  return stripeClient
}

export function getMissingStripeCheckoutConfig() {
  const missing: string[] = []
  const required = [
    [
      "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY",
      process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
    ],
    ["STRIPE_SECRET_KEY", process.env.STRIPE_SECRET_KEY],
    ["BETTER_AUTH_URL", process.env.BETTER_AUTH_URL],
  ] as const

  for (const [name, value] of required) {
    if (!value) missing.push(name)
  }

  if (!process.env.UPSTASH_REDIS_REST_URL && !process.env.KV_REST_API_URL) {
    missing.push("UPSTASH_REDIS_REST_URL or KV_REST_API_URL")
  }
  if (!process.env.UPSTASH_REDIS_REST_TOKEN && !process.env.KV_REST_API_TOKEN) {
    missing.push("UPSTASH_REDIS_REST_TOKEN or KV_REST_API_TOKEN")
  }

  return missing
}

export function isStripeCheckoutConfigured() {
  return getMissingStripeCheckoutConfig().length === 0
}

export function getAppUrl(path: string) {
  const configuredUrl = process.env.BETTER_AUTH_URL
  if (!configuredUrl) {
    throw new Error("BETTER_AUTH_URL is not configured.")
  }

  let appUrl: URL
  try {
    appUrl = new URL(configuredUrl)
  } catch {
    throw new Error("BETTER_AUTH_URL must be a valid absolute URL.")
  }

  if (
    !["http:", "https:"].includes(appUrl.protocol) ||
    appUrl.username ||
    appUrl.password
  ) {
    throw new Error(
      "BETTER_AUTH_URL must use HTTP or HTTPS without credentials."
    )
  }

  return new URL(path, appUrl.origin).toString()
}

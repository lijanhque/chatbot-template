import type { Metadata } from "next"
import Link from "next/link"
import { headers } from "next/headers"
import { notFound } from "next/navigation"

import { Checkout } from "@/components/checkout"
import { PLAN_CONFIG, isPaidPlanId } from "@/lib/plans"
import { getSession } from "@/lib/session"
import { getMissingStripeCheckoutConfig } from "@/lib/stripe"

export const metadata: Metadata = {
  title: "Checkout | Vertix",
  description: "Complete your Vertix plan subscription.",
}

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string | string[] }>
}) {
  const params = await searchParams
  const plan = typeof params.plan === "string" ? params.plan : ""
  if (!isPaidPlanId(plan)) notFound()

  const session = await getSession(await headers())
  const planName = PLAN_CONFIG[plan].name
  const missingCheckoutConfig = getMissingStripeCheckoutConfig()

  return (
    <main className="mx-auto flex min-h-full w-full max-w-4xl flex-col px-5 sm:px-8">
      <header className="flex h-16 shrink-0 items-center border-b">
        <Link
          href="/pricing"
          className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          Back to plans
        </Link>
      </header>

      <section className="flex-1 py-12 sm:py-16">
        <p className="text-sm font-medium text-primary">Vertix subscription</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">
          Complete your {planName} checkout
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {planName} is billed monthly at $
          {(PLAN_CONFIG[plan].priceCents / 100).toFixed(0)} USD.
        </p>

        {!session ? (
          <div className="mt-8 border-t pt-6">
            <p className="text-sm text-muted-foreground">
              Sign in before continuing to secure checkout.
            </p>
            <Link
              href="/login"
              className="mt-4 inline-flex h-10 items-center justify-center bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Sign in to continue
            </Link>
          </div>
        ) : missingCheckoutConfig.length > 0 ? (
          <p
            role="status"
            className="mt-8 border-l-2 border-amber-500 pl-3 text-sm text-muted-foreground"
          >
            Checkout is unavailable. Add these environment variables and restart
            the app: {missingCheckoutConfig.join(", ")}.
          </p>
        ) : (
          <Checkout plan={plan} />
        )}
      </section>
    </main>
  )
}

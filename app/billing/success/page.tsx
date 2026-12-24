import type { Metadata } from "next"
import Link from "next/link"
import { headers } from "next/headers"

import { getSession } from "@/lib/session"
import {
  verifyCheckoutSession,
  type CheckoutVerification,
} from "@/lib/stripe-checkout"

export const metadata: Metadata = {
  title: "Checkout status | Vertix",
  description: "Review the status of your Vertix subscription checkout.",
}

function CheckoutStatus({
  result,
  refreshHref,
}: {
  result: CheckoutVerification
  refreshHref: string
}) {
  const heading =
    result.status === "verified"
      ? result.activated
        ? "Your plan is ready"
        : "Payment confirmed"
      : result.status === "pending"
        ? "Payment is processing"
        : "Checkout needs attention"
  const message =
    result.status === "verified"
      ? result.activated
        ? `Your ${result.plan === "pro" ? "Pro" : "Max"} subscription is active.`
        : "Stripe confirmed your payment. Your plan will unlock as soon as the billing update is received."
      : result.status === "pending"
        ? "Stripe is still confirming your payment. Refresh this page shortly to check again."
        : result.message

  return (
    <section className="max-w-xl border-y py-8">
      <p className="text-sm font-medium text-muted-foreground">
        {result.status === "verified"
          ? result.activated
            ? "Subscription active"
            : "Payment verified"
          : result.status === "pending"
            ? "Confirmation in progress"
            : "Verification failed"}
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">{heading}</h1>
      <p className="mt-3 max-w-prose text-sm leading-6 text-muted-foreground">
        {message}
      </p>

      <div className="mt-7 flex flex-wrap gap-3">
        {result.status === "pending" && (
          <a
            href={refreshHref}
            className="inline-flex h-10 items-center justify-center rounded-lg border px-4 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Refresh status
          </a>
        )}
        <Link
          href="/"
          className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Open chat
        </Link>
        <Link
          href="/settings"
          className="inline-flex h-10 items-center justify-center rounded-lg border px-4 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Billing settings
        </Link>
        {result.status === "error" && (
          <Link
            href="/pricing"
            className="inline-flex h-10 items-center justify-center rounded-lg border px-4 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Return to Pricing
          </Link>
        )}
      </div>
    </section>
  )
}

export default async function BillingSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string | string[] }>
}) {
  const session = await getSession(await headers())
  const params = await searchParams
  const sessionId =
    typeof params.session_id === "string" ? params.session_id : ""
  const refreshHref = `/billing/success?session_id=${encodeURIComponent(sessionId)}`

  let result: CheckoutVerification
  if (!session) {
    result = {
      status: "error",
      message: "Sign in to verify this checkout against your Vertix account.",
    }
  } else {
    result = await verifyCheckoutSession(sessionId, session.user.id)
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-4xl flex-col px-5 sm:px-8">
      <header className="flex h-16 shrink-0 items-center border-b">
        <Link
          href="/"
          className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          Back to chat
        </Link>
      </header>
      <div className="flex flex-1 items-center py-12 sm:py-16">
        <CheckoutStatus result={result} refreshHref={refreshHref} />
      </div>
    </main>
  )
}

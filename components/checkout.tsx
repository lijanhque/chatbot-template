"use client"

import * as React from "react"
import {
  EmbeddedCheckout,
  EmbeddedCheckoutProvider,
} from "@stripe/react-stripe-js"
import { loadStripe } from "@stripe/stripe-js"
import { useRouter } from "next/navigation"

import { startCheckoutSession } from "@/app/actions/stripe"
import type { PaidPlanId } from "@/lib/plans"

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
const stripePromise = publishableKey ? loadStripe(publishableKey) : null

export function Checkout({ plan }: { plan: PaidPlanId }) {
  const router = useRouter()
  const [checkout, setCheckout] = React.useState<{
    clientSecret: string
    sessionId: string
  } | null>(null)
  const [isStarting, setIsStarting] = React.useState(false)
  const [error, setError] = React.useState("")

  const handleComplete = React.useCallback(() => {
    if (!checkout?.sessionId) {
      setError("Unable to verify this checkout. Return to plans and try again.")
      return
    }

    router.replace(
      `/billing/success?session_id=${encodeURIComponent(checkout.sessionId)}`
    )
  }, [checkout, router])
  const checkoutOptions = React.useMemo(
    () => ({
      clientSecret: checkout?.clientSecret,
      onComplete: handleComplete,
    }),
    [checkout, handleComplete]
  )

  async function startCheckout() {
    setError("")
    setIsStarting(true)
    try {
      const result = await startCheckoutSession(plan)
      if (!result.success || !result.clientSecret || !result.sessionId) {
        setError(
          result.success
            ? "Stripe did not return a complete checkout session."
            : result.error
        )
        return
      }
      setCheckout({
        clientSecret: result.clientSecret,
        sessionId: result.sessionId,
      })
    } catch {
      setError("Unable to connect to billing. Try again.")
    } finally {
      setIsStarting(false)
    }
  }

  return (
    <div className="mt-8 border-t pt-6">
      {!stripePromise ? (
        <p role="alert" className="text-sm text-destructive">
          Stripe checkout is not configured.
        </p>
      ) : checkout ? (
        <div className="overflow-hidden border bg-background p-2 sm:p-4">
          <EmbeddedCheckoutProvider
            stripe={stripePromise}
            options={checkoutOptions}
          >
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        </div>
      ) : (
        <button
          type="button"
          disabled={isStarting}
          onClick={() => void startCheckout()}
          className="inline-flex h-10 items-center justify-center bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isStarting ? "Starting checkout…" : "Continue to secure checkout"}
        </button>
      )}

      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

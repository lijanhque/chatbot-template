"use client"

import * as React from "react"
import Link from "next/link"

import { startBillingPortalSession } from "@/app/actions/stripe"
import { PLAN_CONFIG, type PaidPlanId, type PlanId } from "@/lib/plans"

const planCards: {
  id: PlanId
  description: string
}[] = [
  {
    id: "free",
    description: "A useful daily workspace for getting started.",
  },
  {
    id: "pro",
    description: "More room for focused research and connected tools.",
  },
  {
    id: "max",
    description: "Higher limits for sustained, multi-step work.",
  },
]

const currencyFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
})
const numberFormat = new Intl.NumberFormat("en-US")

export function PricingPlans({
  currentPlan,
  isAuthenticated,
  canManageBilling,
  missingCheckoutConfig,
}: {
  currentPlan: PlanId
  isAuthenticated: boolean
  canManageBilling: boolean
  missingCheckoutConfig: string[]
}) {
  const [isOpeningPortal, setIsOpeningPortal] = React.useState(false)
  const [billingError, setBillingError] = React.useState("")

  async function openBillingPortal() {
    setBillingError("")
    setIsOpeningPortal(true)
    try {
      const result = await startBillingPortalSession()
      if (!result.success || !result.url) {
        setBillingError(
          result.success
            ? "Stripe did not return a billing portal URL."
            : result.error
        )
        return
      }
      window.location.assign(result.url)
    } catch {
      setBillingError("Unable to connect to billing. Try again.")
    } finally {
      setIsOpeningPortal(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-16 sm:px-8">
      <header className="flex h-16 items-center justify-between border-b">
        <Link
          href="/"
          className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          Back to chat
        </Link>
        <Link
          href="/settings"
          className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          Settings
        </Link>
      </header>

      <main className="pt-12 sm:pt-16">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-primary">Vertix plans</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
            More room for your work.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
            Choose a monthly plan with limits that fit how often you use AI.
            Every plan resets its daily allowances at midnight UTC.
          </p>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-y py-4">
          <p className="text-sm text-muted-foreground">
            {isAuthenticated
              ? `Current plan: ${PLAN_CONFIG[currentPlan].name}`
              : "Sign in to choose a plan"}
          </p>
          {canManageBilling && (
            <button
              type="button"
              disabled={isOpeningPortal}
              onClick={() => void openBillingPortal()}
              className="rounded-lg border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
            >
              {isOpeningPortal ? "Opening billing…" : "Manage billing"}
            </button>
          )}
        </div>

        {missingCheckoutConfig.length > 0 && (
          <p
            role="status"
            className="mt-5 border-l-2 border-amber-500 pl-3 text-sm text-muted-foreground"
          >
            Paid checkout is unavailable. Missing environment variables:{" "}
            {missingCheckoutConfig.join(", ")}.
          </p>
        )}
        {billingError && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {billingError}
          </p>
        )}
        <div className="mt-7 grid gap-4 md:grid-cols-3">
          {planCards.map((plan) => {
            const config = PLAN_CONFIG[plan.id]
            const isCurrent = isAuthenticated && currentPlan === plan.id
            const paidPlanId: PaidPlanId | null =
              plan.id === "free" ? null : plan.id
            const paidPlan = paidPlanId !== null
            const features = [
              `${numberFormat.format(config.dailyTokenLimit)} tokens per day`,
              `${numberFormat.format(config.dailyConversationLimit)} new chats per day`,
              `${config.requestsPerFiveHours} chat requests every 5 hours; ${config.requestsPerMinute} per minute burst`,
              config.features.agentMode
                ? "Agent mode, Agent Skills, and connected plugins"
                : "Standard chat and built-in tools",
            ]

            return (
              <article
                key={plan.id}
                className={`flex min-h-full flex-col border p-5 sm:p-6 ${
                  plan.id === "pro"
                    ? "border-primary/60 bg-primary/[0.035]"
                    : "border-border"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-xl font-semibold">{config.name}</h2>
                </div>
                <p className="mt-2 min-h-10 text-sm leading-relaxed text-muted-foreground">
                  {plan.description}
                </p>
                <p className="mt-6">
                  <span className="text-4xl font-semibold tracking-tight">
                    {config.priceCents === 0
                      ? "Free"
                      : currencyFormat.format(config.priceCents / 100)}
                  </span>
                  {paidPlan && (
                    <span className="ml-2 text-sm text-muted-foreground">
                      / month
                    </span>
                  )}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {paidPlan
                    ? "Billed monthly. Cancel in billing settings."
                    : "No payment method required."}
                </p>

                <ul className="mt-6 space-y-3 border-t pt-5 text-sm">
                  {features.map((feature) => (
                    <li key={feature} className="flex gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-1 size-1.5 shrink-0 rounded-full bg-primary"
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto pt-7">
                  {isCurrent ? (
                    <span className="flex h-10 items-center justify-center border text-sm font-medium">
                      Current plan
                    </span>
                  ) : !isAuthenticated ? (
                    <Link
                      href="/login"
                      className="flex h-10 items-center justify-center border text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      Sign in to choose
                    </Link>
                  ) : paidPlan && currentPlan !== "free" ? (
                    <button
                      type="button"
                      disabled={!canManageBilling || isOpeningPortal}
                      onClick={() => void openBillingPortal()}
                      className="flex h-10 w-full items-center justify-center border text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Manage billing
                    </button>
                  ) : paidPlanId !== null ? (
                    <Link
                      href={`/checkout?plan=${paidPlanId}`}
                      className="flex h-10 w-full items-center justify-center bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Continue with {config.name}
                    </Link>
                  ) : (
                    <span className="flex h-10 items-center justify-center border text-sm font-medium text-muted-foreground">
                      Included
                    </span>
                  )}
                </div>
              </article>
            )
          })}
        </div>

        <p className="mt-5 max-w-3xl text-xs leading-relaxed text-muted-foreground">
          Request and token limits are usage controls, not a guarantee of
          uninterrupted access to any third-party model provider. Chat requests
          also have short-window burst limits. Daily limits reset at midnight
          UTC.
        </p>
      </main>
    </div>
  )
}

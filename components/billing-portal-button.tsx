"use client"

import * as React from "react"

import { startBillingPortalSession } from "@/app/actions/stripe"

export function BillingPortalButton({ className }: { className?: string }) {
  const [isOpening, setIsOpening] = React.useState(false)
  const [error, setError] = React.useState("")

  async function openPortal() {
    setError("")
    setIsOpening(true)
    try {
      const result = await startBillingPortalSession()
      if (!result.success || !result.url) {
        setError(
          result.success
            ? "Stripe did not return a billing portal URL."
            : result.error
        )
        return
      }
      window.location.assign(result.url)
    } catch {
      setError("Unable to connect to billing. Try again.")
    } finally {
      setIsOpening(false)
    }
  }

  return (
    <div>
      <button
        type="button"
        disabled={isOpening}
        onClick={() => void openPortal()}
        className={className}
      >
        {isOpening ? "Opening billing…" : "Manage billing"}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

"use client"

import { useEffect } from "react"

import { Button } from "@/components/ui/button"

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="flex min-h-0 flex-1 items-center justify-center p-6">
      <div className="flex max-w-md flex-col items-center gap-3 text-center">
        <h1 className="text-lg font-semibold">Unable to load Vertix</h1>
        <p className="text-muted-foreground text-sm">
          Something went wrong while loading Vertix. Try again, and check the
          application logs if the problem continues.
        </p>
        <Button onClick={retry}>Try again</Button>
      </div>
    </main>
  )
}

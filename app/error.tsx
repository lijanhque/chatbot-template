"use client"

import { Button } from "@/components/ui/button"

export default function ErrorPage({
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  return (
    <main className="flex min-h-0 flex-1 items-center justify-center p-6">
      <div className="flex max-w-md flex-col items-center gap-3 text-center">
        <h1 className="text-lg font-semibold">Unable to load Vertix</h1>
        <p className="text-muted-foreground text-sm">
          Vertix couldn&apos;t read your session from PostgreSQL. Verify that
          DATABASE_URL points to a running database reachable by this app, then
          run pnpm db:migrate from the project directory and retry.
        </p>
        <Button onClick={retry}>Try again</Button>
      </div>
    </main>
  )
}

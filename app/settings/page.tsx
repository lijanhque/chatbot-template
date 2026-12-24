import type { Metadata } from "next"
import Link from "next/link"
import { headers } from "next/headers"

import { ThemeSelect } from "@/components/theme-select"
import { BillingPortalButton } from "@/components/billing-portal-button"
import {
  CircleHelp,
  FolderKanban,
  MessageSquare,
  Settings,
} from "@/components/coolicons"
import { getAccountUsage, ensureAccountRecords } from "@/lib/account"
import { getSession } from "@/lib/session"

export const metadata: Metadata = {
  title: "Settings | Vertix",
  description: "Manage your Vertix appearance, account, and usage.",
}

const formatNumber = new Intl.NumberFormat("en-US").format

export default async function SettingsPage() {
  const session = await getSession(await headers())
  let usage = null

  if (session) {
    await ensureAccountRecords(session.user.id)
    usage = await getAccountUsage(session.user.id)
  }

  return (
    <div className="flex h-full min-h-0 w-full">
      <aside className="hidden h-full w-72 shrink-0 flex-col border-r bg-background md:flex">
        <div className="flex h-16 shrink-0 items-center border-b px-5">
          <Link href="/" className="flex items-center gap-2.5 font-semibold">
            <span className="vertix-mark" aria-hidden="true">
              V
            </span>
            <span className="vertix-wordmark text-xl">Vertix</span>
          </Link>
        </div>

        <div className="p-4">
          <Link
            href="/"
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            New chat
          </Link>
        </div>

        <nav aria-label="Workspace" className="space-y-1 px-3">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors hover:bg-muted"
          >
            <MessageSquare
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
            Workspace
          </Link>
          <Link
            href="/projects"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors hover:bg-muted"
          >
            <FolderKanban
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
            Projects
          </Link>
          <Link
            href="/settings"
            aria-current="page"
            className="flex items-center gap-3 rounded-lg bg-muted px-3 py-2.5 text-sm font-medium"
          >
            <Settings
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
            Settings
          </Link>
        </nav>

        <div className="mt-auto border-t p-4">
          <Link
            href="/help"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <CircleHelp className="size-4" aria-hidden="true" />
            Help
          </Link>
        </div>
      </aside>

      <main className="mx-auto flex h-full w-full max-w-5xl min-w-0 flex-1 flex-col px-5 sm:px-8">
        <header className="flex h-16 shrink-0 items-center border-b md:hidden">
          <Link
            href="/"
            className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            Back to chat
          </Link>
        </header>

        <section className="min-h-0 flex-1 overflow-y-auto py-10 sm:py-14">
          <div className="mb-8 max-w-2xl">
            <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Adjust how Vertix looks and review your account.
            </p>
          </div>

          <div className="max-w-2xl divide-y border-y">
            <section className="flex flex-wrap items-center justify-between gap-4 py-5">
              <div>
                <h2 className="text-sm font-semibold">Appearance</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Choose a light, dark, or system-matched theme.
                </p>
              </div>
              <ThemeSelect />
            </section>

            <section className="py-5">
              <h2 className="text-sm font-semibold">Account</h2>
              {session ? (
                <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-muted-foreground">Name</dt>
                    <dd className="mt-1 font-medium">{session.user.name}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Email</dt>
                    <dd className="mt-1 font-medium break-all">
                      {session.user.email}
                    </dd>
                  </div>
                </dl>
              ) : (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-muted-foreground">
                    Sign in to save and manage your conversations.
                  </p>
                  <Link
                    href="/login"
                    className="inline-flex h-9 items-center justify-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    Sign in
                  </Link>
                </div>
              )}
            </section>

            {usage && (
              <section className="py-5">
                <h2 className="text-sm font-semibold">Plan and usage</h2>
                <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-medium">{usage.planName} plan</p>
                  <p className="text-xs text-muted-foreground">
                    {formatNumber(usage.tokensUsed)} of{" "}
                    {formatNumber(usage.dailyTokenLimit)} tokens used today
                  </p>
                </div>
                <div
                  className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                  aria-label="Daily tokens used"
                  aria-valuemin={0}
                  aria-valuemax={usage.dailyTokenLimit}
                  aria-valuenow={Math.min(
                    usage.tokensUsed,
                    usage.dailyTokenLimit
                  )}
                >
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{
                      width: `${Math.min(
                        100,
                        (usage.tokensUsed / usage.dailyTokenLimit) * 100
                      )}%`,
                    }}
                  />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {formatNumber(usage.conversationsStartedToday)} of{" "}
                  {formatNumber(usage.dailyConversationLimit)} new chats started
                  today.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Link
                    href="/pricing"
                    className="inline-flex h-9 items-center justify-center rounded-lg border px-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {usage.plan === "free" ? "Compare plans" : "View plans"}
                  </Link>
                  {usage.canManageBilling && (
                    <BillingPortalButton className="inline-flex h-9 items-center justify-center rounded-lg px-3 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60" />
                  )}
                </div>
              </section>
            )}

            {session && (
              <section className="flex flex-wrap items-center justify-between gap-3 py-5">
                <div>
                  <h2 className="text-sm font-semibold">Connected tools</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Manage GitHub, Google, and Notion connections from the chat
                    workspace.
                  </p>
                </div>
                <Link
                  href="/"
                  className="text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                >
                  Open workspace
                </Link>
              </section>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}

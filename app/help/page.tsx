import type { Metadata } from "next"
import Link from "next/link"

import { ArrowLeft, ChevronRight } from "@/components/coolicons"

export const metadata: Metadata = {
  title: "Help | Vertix",
  description: "Learn how to use Vertix chat, projects, tools, and skills.",
}

const topics = [
  {
    title: "Start a conversation",
    description:
      "Choose a starter prompt or write your own. Sign in to send messages and keep your conversation history.",
  },
  {
    title: "Keep work in projects",
    description:
      "Create a project to bring related chats, source files, instructions, and connected tools into one workspace. Open its Sources tab to upload or remove files that project chats can search.",
    href: "/projects",
    linkLabel: "Open projects",
  },
  {
    title: "Choose tools for a chat",
    description:
      "Open Plugins or the tools menu in the chat composer to select connected services and optional capabilities. Some tools require account or server configuration.",
  },
  {
    title: "Use Agent Skills",
    description:
      "Skills add reusable instructions to an agent-mode chat. They do not grant extra tool permissions.",
  },
  {
    title: "Understand usage",
    description:
      "Your workspace shows daily token and new-chat usage. Free-plan limits refresh at 00:00 UTC.",
    href: "/settings",
    linkLabel: "Review usage",
  },
]

export default function HelpPage() {
  return (
    <main className="mx-auto flex h-full w-full max-w-5xl flex-col px-5 sm:px-8">
      <header className="flex h-16 shrink-0 items-center border-b">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to chat
        </Link>
      </header>

      <section className="min-h-0 flex-1 overflow-y-auto py-10 sm:py-14">
        <div className="mb-8 max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight">Help</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            A quick guide to the parts of Vertix you can use today.
          </p>
        </div>

        <div className="max-w-3xl divide-y border-y">
          {topics.map((topic) => (
            <article key={topic.title} className="py-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="max-w-2xl">
                  <h2 className="text-sm font-semibold">{topic.title}</h2>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {topic.description}
                  </p>
                </div>
                {topic.href && (
                  <Link
                    href={topic.href}
                    className="inline-flex shrink-0 items-center gap-1 text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                  >
                    {topic.linkLabel}
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  )
}

import type { Metadata } from "next"
import { headers } from "next/headers"

import { MODELS } from "@/lib/models"
import { Chat } from "@/components/chat"
import { ensureAccountRecords, getAccountUsage } from "@/lib/account"
import { listConversations } from "@/lib/chat-store"
import { getFreshPromptSuggestions } from "@/lib/prompt-suggestions"
import { getSession } from "@/lib/session"

export const metadata: Metadata = {
  title: "Vertix",
  description:
    "Chat with AI using Vertix.",
}

export default async function Page() {
  const session = await getSession(await headers())
  const suggestions = getFreshPromptSuggestions()

  if (!session) {
    return (
      <Chat models={MODELS} user={null} initialSuggestions={suggestions} />
    )
  }

  await ensureAccountRecords(session.user.id)
  const [conversations, usage] = await Promise.all([
    listConversations(session.user.id),
    getAccountUsage(session.user.id),
  ])

  return (
    <Chat
      models={MODELS}
      initialSuggestions={suggestions}
      user={{
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        image: session.user.image ?? null,
      }}
      initialConversations={conversations}
      initialUsage={usage}
    />
  )
}

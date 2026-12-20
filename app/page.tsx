import type { Metadata } from "next"
import { headers } from "next/headers"

import { MODELS } from "@/lib/models"
import { Chat } from "@/components/chat"
import { getFreshPromptSuggestions } from "@/lib/prompt-suggestions"
import { isParallelConfigured } from "@/lib/parallel"
import { isCodeExecutionConfigured } from "@/lib/code-execution"
import { isAgentModeConfigured } from "@/lib/vertex"

export const metadata: Metadata = {
  title: "Vertix",
  description: "Chat with AI using Vertix.",
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const session =
    process.env.BETTER_AUTH_SECRET && process.env.DATABASE_URL
      ? await (await import("@/lib/session")).getSession(await headers())
      : null
  const suggestions = getFreshPromptSuggestions()
  const parallelSearchConfigured = isParallelConfigured()
  const codeExecutionConfigured = isCodeExecutionConfigured()
  const agentModeConfigured = isAgentModeConfigured()
  const query = await searchParams
  const githubConnectionResult =
    query.integration === "github"
      ? typeof query.integrationError === "string"
        ? query.integrationError
        : "connected"
      : null
  const googleConnectionResult =
    query.integration === "google"
      ? typeof query.integrationError === "string"
        ? query.integrationError
        : "connected"
      : null
  const notionConnectionResult =
    query.integration === "notion"
      ? typeof query.integrationError === "string"
        ? query.integrationError
        : "connected"
      : null
  if (!session) {
    return (
      <Chat
        models={MODELS}
        user={null}
        initialSuggestions={suggestions}
        githubConnectionResult={githubConnectionResult}
        googleConnectionResult={googleConnectionResult}
        notionConnectionResult={notionConnectionResult}
        parallelSearchConfigured={parallelSearchConfigured}
        codeExecutionConfigured={codeExecutionConfigured}
        agentModeConfigured={agentModeConfigured}
      />
    )
  }

  const [{ ensureAccountRecords, getAccountUsage }, { listConversations }] =
    await Promise.all([import("@/lib/account"), import("@/lib/chat-store")])

  await ensureAccountRecords(session.user.id)
  const [conversations, usage] = await Promise.all([
    listConversations(session.user.id),
    getAccountUsage(session.user.id),
  ])

  return (
    <Chat
      models={MODELS}
      initialSuggestions={suggestions}
      githubConnectionResult={githubConnectionResult}
      googleConnectionResult={googleConnectionResult}
      notionConnectionResult={notionConnectionResult}
      parallelSearchConfigured={parallelSearchConfigured}
      codeExecutionConfigured={codeExecutionConfigured}
      agentModeConfigured={agentModeConfigured}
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

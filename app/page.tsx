import type { Metadata } from "next"
import { headers } from "next/headers"

import { MODELS } from "@/lib/models"
import { Chat } from "@/components/chat"
import { ensureAccountRecords, getAccountUsage } from "@/lib/account"
import { listConversations } from "@/lib/chat-store"
import { getFreshPromptSuggestions } from "@/lib/prompt-suggestions"
import { isParallelConfigured } from "@/lib/parallel"
import { isWebSearchConfigured } from "@/tools/web_search"
import { isCodeExecutionConfigured } from "@/lib/code-execution"
import { isAgentModeConfigured } from "@/lib/vertex"
import { getSession } from "@/lib/session"

export const metadata: Metadata = {
  title: "Vertix",
  description: "Chat with AI using Vertix.",
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const session = await getSession(await headers())
  const suggestions = getFreshPromptSuggestions()
  const parallelSearchConfigured = isParallelConfigured()
  const webSearchConfigured = isWebSearchConfigured()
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
        webSearchConfigured={webSearchConfigured}
        codeExecutionConfigured={codeExecutionConfigured}
        agentModeConfigured={agentModeConfigured}
      />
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
      githubConnectionResult={githubConnectionResult}
      googleConnectionResult={googleConnectionResult}
      notionConnectionResult={notionConnectionResult}
      parallelSearchConfigured={parallelSearchConfigured}
      webSearchConfigured={webSearchConfigured}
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

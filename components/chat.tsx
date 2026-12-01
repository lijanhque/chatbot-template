"use client"

import * as React from "react"
import { useChat } from "@ai-sdk/react"
import { lastAssistantMessageIsCompleteWithToolCalls } from "ai"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ChevronDown,
  CircleHelp,
  LogOut,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  Sparkles,
  X,
} from "lucide-react"

import { type GatewayModel } from "@/lib/models"
import {
  getFreshPromptSuggestions,
  type PromptSuggestion,
} from "@/lib/prompt-suggestions"
import { type ChatUIMessage } from "@/tools"
import { cn } from "@/lib/utils"
import { authClient } from "@/lib/auth-client"
import { ChatMessage } from "@/components/chat-message"
import { PromptForm } from "@/components/prompt-form"
import { QuestionCard } from "@/components/question-card"
import { StatusIcon } from "@/components/status-icon"
import { Suggestions } from "@/components/suggestions"
import { ThemeSelect } from "@/components/theme-select"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Message, MessageContent } from "@/components/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller"
import { Trace, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace"
import type { FileUIPart } from "ai"
import type { ConversationSummary } from "@/lib/chat-store"

type ChatUser = {
  id: string
  name: string
  email: string
  image: string | null
}

type ChatUsage = {
  tokensUsed: number
  monthlyTokenLimit: number
  conversationsStartedToday: number
  dailyConversationLimit: number
}

export function Chat({
  models,
  user,
  initialSuggestions,
  initialConversations = [],
  initialUsage = null,
}: {
  models: GatewayModel[]
  user: ChatUser | null
  initialSuggestions: PromptSuggestion[]
  initialConversations?: ConversationSummary[]
  initialUsage?: ChatUsage | null
}) {
  const router = useRouter()
  const [model, setModel] = React.useState(models[0]?.id ?? "")
  const [sidebarOpen, setSidebarOpen] = React.useState(false)
  const [suggestions, setSuggestions] = React.useState(initialSuggestions)
  const [activeConversationId, setActiveConversationId] = React.useState<
    string | null
  >(null)
  const conversations = initialConversations
  const usage = initialUsage
  const [conversationError, setConversationError] = React.useState("")
  const [isLoadingConversation, setIsLoadingConversation] =
    React.useState(false)

  const {
    messages,
    sendMessage,
    regenerate,
    status,
    stop,
    error,
    addToolOutput,
    setMessages,
  } = useChat<ChatUIMessage>({
    // Resume the conversation automatically once the user has answered the
    // ask_user questionnaire.
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    onFinish: () => router.refresh(),
  })

  const resolvedModel = models.some((m) => m.id === model)
    ? model
    : (models[0]?.id ?? "")

  const isBusy = status === "submitted" || status === "streaming"

  const startNewChat = () => {
    setMessages([])
    setSuggestions(getFreshPromptSuggestions())
    setActiveConversationId(null)
    setConversationError("")
    setSidebarOpen(false)
  }

  function sendPrompt(
    text: string,
    files: FileUIPart[] = [],
    askUserFirst = false
  ) {
    if (!user) {
      router.push("/login")
      return
    }

    const conversationId = activeConversationId ?? crypto.randomUUID()
    setActiveConversationId(conversationId)
    setConversationError("")
    return sendMessage(
      { text, files },
      {
        body: {
          model: resolvedModel,
          conversationId,
          ...(askUserFirst ? { askUserFirst: true } : {}),
        },
      }
    )
  }

  async function openConversation(conversationId: string) {
    setIsLoadingConversation(true)
    setConversationError("")

    try {
      const response = await fetch(
        `/api/conversations/${encodeURIComponent(conversationId)}`
      )
      const result = (await response.json()) as {
        messages?: ChatUIMessage[]
        error?: string
      }

      if (!response.ok || !result.messages) {
        throw new Error(result.error ?? "Unable to load this conversation.")
      }

      setMessages(result.messages)
      setActiveConversationId(conversationId)
      setSidebarOpen(false)
    } catch (error) {
      setConversationError(
        error instanceof Error
          ? error.message
          : "Unable to load this conversation."
      )
    } finally {
      setIsLoadingConversation(false)
    }
  }

  async function handleSignOut() {
    setConversationError("")
    try {
      const result = await authClient.signOut()
      if (result.error) {
        setConversationError(result.error.message ?? "Unable to sign out.")
        return
      }
      router.replace("/login")
      router.refresh()
    } catch (error) {
      setConversationError(
        error instanceof Error ? error.message : "Unable to sign out."
      )
    }
  }

  const conversationGroups = React.useMemo(() => {
    const groups = new Map<string, ConversationSummary[]>([
      ["Today", []],
      ["Yesterday", []],
      ["Previous 7 days", []],
      ["Older", []],
    ])
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)
    const previousWeek = new Date(today)
    previousWeek.setDate(previousWeek.getDate() - 7)

    for (const conversation of conversations) {
      const updatedAt = new Date(conversation.updatedAt)
      const group =
        updatedAt >= today
          ? "Today"
          : updatedAt >= yesterday
            ? "Yesterday"
            : updatedAt >= previousWeek
              ? "Previous 7 days"
              : "Older"
      groups.get(group)?.push(conversation)
    }

    return [...groups].filter(([, items]) => items.length > 0)
  }, [conversations])

  const userInitials =
    user?.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") ?? ""

  const lastMessage = messages.at(-1)
  const pendingQuestion =
    lastMessage?.role === "assistant"
      ? lastMessage.parts.find(
          (part): part is Extract<typeof part, { type: "tool-ask_user" }> =>
            part.type === "tool-ask_user" &&
            (part.state === "input-streaming" ||
              part.state === "input-available")
        )
      : undefined

  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside
        id="chat-sidebar"
        aria-label="Chat sidebar"
        aria-hidden={!sidebarOpen}
        inert={!sidebarOpen}
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r bg-background transition-transform duration-200 md:z-20",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b px-5">
          <Link href="/" className="flex items-center gap-2.5 font-semibold">
            <span className="vertix-mark" aria-hidden="true">
              V
            </span>
            <span className="vertix-wordmark text-xl">Vertix</span>
          </Link>
          <button
            type="button"
            className="inline-flex size-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:hidden"
            aria-label="Close sidebar"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4">
          <button
            type="button"
            onClick={startNewChat}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            <Plus className="size-4" aria-hidden="true" />
            New chat
          </button>
        </div>

        <nav
          aria-label="Message history"
          className="min-h-0 flex-1 overflow-y-auto px-3 pb-4"
        >
          <p className="px-2 pb-2 text-xs font-medium text-muted-foreground">
            Your chats
          </p>
          {conversationGroups.map(([label, items]) => (
            <div key={label} className="mb-4">
              <p className="px-2 py-1.5 text-xs text-muted-foreground/80">
                {label}
              </p>
              <div className="space-y-0.5">
                {items.map((conversation) => (
                  <button
                    type="button"
                    key={conversation.id}
                    disabled={isLoadingConversation}
                    onClick={() => openConversation(conversation.id)}
                    aria-current={
                      activeConversationId === conversation.id
                        ? "page"
                        : undefined
                    }
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm transition-colors hover:bg-muted disabled:opacity-50",
                      activeConversationId === conversation.id &&
                        "bg-muted font-medium text-foreground"
                    )}
                  >
                    <MessageSquare
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span className="truncate">{conversation.title}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
          {conversations.length === 0 && (
            <p className="px-2 py-2 text-sm text-muted-foreground">
              Your conversations will appear here.
            </p>
          )}
        </nav>

        <div className="mt-auto space-y-3 border-t p-4">
          {usage && (
            <div className="rounded-xl border bg-card p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Sparkles
                    className="size-4 text-amber-500"
                    aria-hidden="true"
                  />
                  Free plan
                </div>
                <span className="text-xs text-muted-foreground">
                  {usage.tokensUsed.toLocaleString()} /{" "}
                  {usage.monthlyTokenLimit.toLocaleString()}
                </span>
              </div>
              <div
                className="mb-3 h-1.5 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-label="Monthly tokens used"
                aria-valuemin={0}
                aria-valuemax={usage.monthlyTokenLimit}
                aria-valuenow={Math.min(
                  usage.tokensUsed,
                  usage.monthlyTokenLimit
                )}
              >
                <div
                  className="h-full rounded-full bg-primary"
                  style={{
                    width: `${Math.min(
                      100,
                      (usage.tokensUsed / usage.monthlyTokenLimit) * 100
                    )}%`,
                  }}
                />
              </div>
              <p className="mb-3 text-xs leading-relaxed text-muted-foreground">
                {Math.max(
                  0,
                  usage.monthlyTokenLimit - usage.tokensUsed
                ).toLocaleString()}{" "}
                tokens remaining this month
              </p>
              <p className="text-xs text-muted-foreground">
                {usage.conversationsStartedToday.toLocaleString()} /{" "}
                {usage.dailyConversationLimit.toLocaleString()} new chats today
              </p>
            </div>
          )}

          {user ? (
            <button
              type="button"
              className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-muted"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
                {userInitials}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">
                  {user.name}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {user.email}
                </span>
              </span>
              <ChevronDown
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </button>
          ) : (
            <div className="space-y-2 rounded-xl border bg-card p-3.5">
              <p className="text-sm font-medium">Sign in to save your chats</p>
              <div className="flex gap-2">
                <Link
                  href="/login"
                  className="flex-1 rounded-lg bg-primary px-3 py-2 text-center text-xs font-medium text-primary-foreground"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="flex-1 rounded-lg border px-3 py-2 text-center text-xs font-medium"
                >
                  Sign up
                </Link>
              </div>
            </div>
          )}
          <div className="flex items-center justify-between px-2 py-1">
            <span className="text-xs text-muted-foreground">Appearance</span>
            <ThemeSelect />
          </div>
          <div
            className={cn("grid gap-1", user ? "grid-cols-3" : "grid-cols-2")}
          >
            <button
              type="button"
              aria-label="Settings"
              className="flex h-8 items-center justify-center gap-1 rounded-lg text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Settings className="size-3.5" aria-hidden="true" />
              Settings
            </button>
            <button
              type="button"
              aria-label="Help"
              className="flex h-8 items-center justify-center gap-1 rounded-lg text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <CircleHelp className="size-3.5" aria-hidden="true" />
              Help
            </button>
            {user && (
              <button
                type="button"
                aria-label="Log out"
                className="flex h-8 items-center justify-center gap-1 rounded-lg text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                onClick={handleSignOut}
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                Log out
              </button>
            )}
          </div>
        </div>
      </aside>

      <section
        className={cn(
          "flex min-w-0 flex-1 flex-col transition-[margin] duration-200",
          sidebarOpen && "md:ml-72"
        )}
      >
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
              aria-expanded={sidebarOpen}
              aria-controls="chat-sidebar"
              onClick={() => setSidebarOpen((open) => !open)}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {sidebarOpen ? (
                <PanelLeftClose className="size-4" aria-hidden="true" />
              ) : (
                <PanelLeftOpen className="size-4" aria-hidden="true" />
              )}
            </button>
            <div className="min-w-0">
              <p className="vertix-wordmark truncate text-sm font-semibold">
                Vertix
              </p>
              <p className="hidden text-xs text-muted-foreground sm:block">
                Your AI assistant
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={startNewChat}
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors hover:bg-muted"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">New chat</span>
          </button>
        </header>

        <div className="mx-auto flex min-h-0 w-full flex-1 flex-col">
          {messages.length === 0 ? (
            <div className="flex flex-1 items-center justify-center p-6">
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>What can I help with?</EmptyTitle>
                  <EmptyDescription>
                    Pick a model and start chatting. Responses stream from
                    Google Gemini.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Suggestions
                    suggestions={suggestions}
                    onSelect={(suggestion) =>
                      sendPrompt(
                        suggestion.prompt,
                        [],
                        suggestion.askUserFirst
                      )
                    }
                  />
                </EmptyContent>
              </Empty>
            </div>
          ) : (
            <MessageScrollerProvider>
              <MessageScroller className="flex-1">
                <MessageScrollerViewport>
                  <MessageScrollerContent className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-6 py-6">
                    {messages.map((message) => (
                      <MessageScrollerItem
                        key={message.id}
                        messageId={message.id}
                        scrollAnchor={message.role === "user"}
                      >
                        <ChatMessage
                          message={message}
                          isStreaming={isBusy && message.id === lastMessage?.id}
                          onRetry={
                            !isBusy && message.id === lastMessage?.id
                              ? () =>
                                  regenerate({
                                    messageId: message.id,
                                    body: {
                                      model: resolvedModel,
                                      conversationId: activeConversationId,
                                    },
                                  })
                              : undefined
                          }
                        />
                      </MessageScrollerItem>
                    ))}
                    {status === "submitted" && (
                      <MessageScrollerItem messageId="thinking">
                        <Message>
                          <MessageContent>
                            <Trace>
                              <TraceLine status="running">
                                <TraceIcon>
                                  <StatusIcon status="running" />
                                </TraceIcon>
                                <TraceTitle>Thinking</TraceTitle>
                              </TraceLine>
                            </Trace>
                          </MessageContent>
                        </Message>
                      </MessageScrollerItem>
                    )}
                  </MessageScrollerContent>
                  {pendingQuestion && (
                    <QuestionCard
                      part={pendingQuestion}
                      onAnswer={(toolCallId, answer) =>
                        addToolOutput({
                          tool: "ask_user",
                          toolCallId,
                          output: answer,
                          options: {
                            body: {
                              model: resolvedModel,
                              conversationId: activeConversationId,
                            },
                          },
                        })
                      }
                    />
                  )}
                </MessageScrollerViewport>
                <MessageScrollerButton />
              </MessageScroller>
            </MessageScrollerProvider>
          )}

          <div className="mx-auto flex w-full max-w-2xl flex-col gap-2 px-6 pb-6">
            {(error || conversationError) && (
              <Alert variant="destructive">
                <AlertTitle>Request failed</AlertTitle>
                <AlertDescription>
                  {conversationError || error?.message}
                </AlertDescription>
              </Alert>
            )}
            <PromptForm
              models={models}
              model={resolvedModel}
              onModelChange={setModel}
              isBusy={isBusy}
              userId={user?.id ?? null}
              onRequireAuth={() => router.push("/login")}
              onSubmit={sendPrompt}
              onStop={() => stop()}
            />
          </div>
        </div>
      </section>
    </div>
  )
}

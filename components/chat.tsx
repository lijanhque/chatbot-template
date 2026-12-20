"use client"

import * as React from "react"
import { useChat } from "@ai-sdk/react"
import {
  lastAssistantMessageIsCompleteWithApprovalResponses,
  lastAssistantMessageIsCompleteWithToolCalls,
} from "ai"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clock3,
  CircleHelp,
  FolderKanban,
  LogOut,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Puzzle,
  Settings,
  Sparkles,
  X,
} from "lucide-react"
import { GridFullWaveLoader } from "@/components/ui/grid-full-wave-loader";

import { AGENT_MODEL_ID, type GatewayModel } from "@/lib/models"
import {
  getFreshPromptSuggestions,
  type PromptSuggestion,
} from "@/lib/prompt-suggestions"
import { type ChatUIMessage, type PluginId } from "@/tools"
import { cn } from "@/lib/utils"
import { authClient } from "@/lib/auth-client"
import { ChatMessage } from "@/components/chat-message"
import { PromptForm } from "@/components/prompt-form"
import { QuestionCard } from "@/components/question-card"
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

const formatNumber = new Intl.NumberFormat("en-US").format
const subscribeToHydration = () => () => {}
const getHydratedSnapshot = () => true
const getServerHydrationSnapshot = () => false

function VertixGlyph() {
  return (
    <svg
      viewBox="0 0 32 32"
      className="size-5"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6.5 7.5h5.2L16 20.8l4.3-13.3h5.2L16 27 6.5 7.5Z"
        fill="currentColor"
      />
      <circle cx="25.5" cy="7" r="2" fill="currentColor" />
      <circle cx="7" cy="24.5" r="1.5" fill="currentColor" opacity=".65" />
    </svg>
  )
}

type ChatUser = {
  id: string
  name: string
  email: string
  image: string | null
}

type ChatUsage = {
  tokensUsed: number
  dailyTokenLimit: number
  conversationsStartedToday: number
  dailyConversationLimit: number
}

type ProjectSource = {
  id: string
  name: string
  contentType: string
  status: string
  createdAt: string
}

type ProjectTab = "chats" | "sources"

export function Chat({
  models,
  user,
  projectId,
  projectName,
  projectPluginIds = [],
  initialSuggestions,
  initialConversations = [],
  initialUsage = null,
  githubConnectionResult,
  googleConnectionResult,
  notionConnectionResult,
  parallelSearchConfigured = false,
  webSearchConfigured = false,
  codeExecutionConfigured = false,
  agentModeConfigured = false,
  onProjectSettingsOpen,
  activeTab,
  onTabChange,
  sources,
  isUploading,
  projectError,
  notice,
  removingSourceId,
  removeSource,
  chooseSourceFile,
  setIsSettingsOpen,
}: {
  models: GatewayModel[]
  user: ChatUser | null
  projectId?: string
  projectName?: string
  projectPluginIds?: PluginId[]
  initialSuggestions: PromptSuggestion[]
  initialConversations?: ConversationSummary[]
  initialUsage?: ChatUsage | null
  githubConnectionResult?: string | null
  googleConnectionResult?: string | null
  notionConnectionResult?: string | null
  parallelSearchConfigured?: boolean
  webSearchConfigured?: boolean
  codeExecutionConfigured?: boolean
  agentModeConfigured?: boolean
  onProjectSettingsOpen?: () => void
  activeTab?: ProjectTab
  onTabChange?: (tab: ProjectTab) => void
  sources?: ProjectSource[]
  isUploading?: boolean
  projectError?: string
  notice?: string
  removingSourceId?: string | null
  removeSource?: (sourceId: string) => void
  chooseSourceFile?: () => void
  setIsSettingsOpen?: (open: boolean) => void
}) {
  const router = useRouter()
  const [model, setModel] = React.useState(models[0]?.id ?? "")
  const [sidebarOpen, setSidebarOpen] = React.useState(false)
  const [isPluginDialogOpen, setIsPluginDialogOpen] = React.useState(
    Boolean(
      githubConnectionResult || googleConnectionResult || notionConnectionResult
    )
  )
  const hasMounted = React.useSyncExternalStore(
    subscribeToHydration,
    getHydratedSnapshot,
    getServerHydrationSnapshot
  )
  const [suggestions, setSuggestions] = React.useState(initialSuggestions)
  const [activeConversationId, setActiveConversationId] = React.useState<
    string | null
  >(null)
  const [activePluginIds, setActivePluginIds] = React.useState<PluginId[]>(
    projectPluginIds
  )
  const [parallelSearchEnabled, setParallelSearchEnabled] =
    React.useState(false)
  const [webSearchEnabled, setWebSearchEnabled] =
    React.useState(false)
  const [codeExecutionEnabled, setCodeExecutionEnabled] = React.useState(false)
  const [agentModeEnabled, setAgentModeEnabled] = React.useState(false)
  const [canvasEnabled, setCanvasEnabled] = React.useState(false)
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
    addToolApprovalResponse,
    setMessages,
  } = useChat<ChatUIMessage>({
    // Resume the conversation automatically once the user has answered the
    // ask_user questionnaire.
    sendAutomaticallyWhen: ({ messages }) =>
      lastAssistantMessageIsCompleteWithToolCalls({ messages }) ||
      lastAssistantMessageIsCompleteWithApprovalResponses({ messages }),
    onFinish: () => router.refresh(),
  })

  function respondToToolApproval(approvalId: string, approved: boolean) {
    addToolApprovalResponse({
      id: approvalId,
      approved,
      options: {
        body: {
          model: effectiveModel,
          agentMode: agentModeEnabled,
          conversationId: activeConversationId,
          ...(projectId ? { projectId } : {}),
          pluginIds: activePluginIds,
          parallelSearchEnabled,
          webSearchEnabled,
          codeExecutionEnabled,
          canvasEnabled,
        },
      },
    })
  }

  const resolvedModel = models.some((m) => m.id === model)
    ? model
    : (models[0]?.id ?? "")
  const effectiveModel = agentModeEnabled ? AGENT_MODEL_ID : resolvedModel

  const isBusy = status === "submitted" || status === "streaming"

  const startNewChat = () => {
    setMessages([])
    setSuggestions(getFreshPromptSuggestions())
    setActiveConversationId(null)
    setConversationError("")
    setSidebarOpen(false)
  }

  async function sendPrompt(
    text: string,
    files: FileUIPart[] = [],
    askUserFirst = false,
    pluginIds = activePluginIds,
    useParallelSearch = parallelSearchEnabled,
    useWebSearch = webSearchEnabled,
    useCodeExecution = codeExecutionEnabled,
    useAgentMode = agentModeEnabled,
    useCanvas = canvasEnabled
  ) {
    if (!user) {
      router.push("/login")
      return
    }

    const conversationId = activeConversationId ?? crypto.randomUUID()
    setActiveConversationId(conversationId)
    if (projectId) {
      const settingsResponse = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pluginIds }),
      })
      if (!settingsResponse.ok) {
        setConversationError("Unable to save this project's integrations.")
        return
      }
    }
    setActivePluginIds(pluginIds)
    setConversationError("")
    return sendMessage(
      { text, files },
      {
        body: {
          model: useAgentMode ? AGENT_MODEL_ID : resolvedModel,
          agentMode: useAgentMode,
          conversationId,
          ...(projectId ? { projectId } : {}),
          pluginIds,
          parallelSearchEnabled: useParallelSearch,
          webSearchEnabled: useWebSearch,
          codeExecutionEnabled: useCodeExecution,
          canvasEnabled: useCanvas,
          ...(askUserFirst ? { askUserFirst: true } : {}),
        },
      }
    )
  }

  function submitTextQuestionnaire(
    answers: { question: string; answer: string }[]
  ) {
    if (!user || !activeConversationId) return

    void sendMessage(
      {
        text: answers
          .map(({ question, answer }) => `${question}\n${answer}`)
          .join("\n\n"),
      },
      {
        body: {
          model: effectiveModel,
          agentMode: agentModeEnabled,
          conversationId: activeConversationId,
          ...(projectId ? { projectId } : {}),
          pluginIds: activePluginIds,
          parallelSearchEnabled,
          webSearchEnabled,
          codeExecutionEnabled,
          canvasEnabled,
        },
      }
    )
  }

  async function openConversation(conversationId: string) {
    setIsLoadingConversation(true)
    setConversationError("")

    try {
      const projectQuery = projectId
        ? `?projectId=${encodeURIComponent(projectId)}`
        : ""
      const response = await fetch(
        `/api/conversations/${encodeURIComponent(conversationId)}${projectQuery}`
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
    if (!hasMounted) {
      return []
    }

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
  }, [conversations, hasMounted])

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
              <VertixGlyph />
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

        <nav aria-label="Workspace" className="space-y-1 px-3 pb-4">
          <Link
            href="/projects"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-3 rounded-lg bg-muted px-3 py-2.5 text-sm font-medium"
          >
            <FolderKanban
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
            Projects
          </Link>
          <button
            type="button"
            onClick={() => setIsPluginDialogOpen(true)}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted"
          >
            <Puzzle
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
            Plugins
            <ChevronRight
              className="ml-auto size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            disabled
            title="Schedule is coming soon"
            className="flex w-full cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-muted-foreground/70"
          >
            <CalendarDays className="size-4" aria-hidden="true" />
            Schedule
            <span className="ml-auto text-[10px]">Soon</span>
          </button>
          <button
            type="button"
            disabled
            title="Skills are coming soon"
            className="flex w-full cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-muted-foreground/70"
          >
            <Sparkles className="size-4" aria-hidden="true" />
            Skills
            <span className="ml-auto text-[10px]">Soon</span>
          </button>
        </nav>

        <nav
          aria-label="Recent conversations"
          className="min-h-0 flex-1 overflow-y-auto px-3 pb-4"
        >
          <details open className="group">
            <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-2 py-2 text-xs font-medium text-muted-foreground marker:hidden [&::-webkit-details-marker]:hidden">
              <Clock3 className="size-3.5" aria-hidden="true" />
              Recent
              <ChevronDown
                className="ml-auto size-3.5 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="pt-1">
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
            </div>
          </details>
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
                  {formatNumber(usage.tokensUsed)} /{" "}
                  {formatNumber(usage.dailyTokenLimit)}
                </span>
              </div>
              <div
                className="mb-3 h-1.5 overflow-hidden rounded-full bg-muted"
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
              <p className="mb-3 text-xs leading-relaxed text-muted-foreground">
                {formatNumber(
                  Math.max(0, usage.dailyTokenLimit - usage.tokensUsed)
                )}{" "}
                tokens remaining today
              </p>
              <p className="text-xs text-muted-foreground">
                {formatNumber(usage.conversationsStartedToday)} /{" "}
                {formatNumber(usage.dailyConversationLimit)} new chats today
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
            <div className="flex min-w-0 items-center gap-2">
              <span className="vertix-mark" aria-hidden="true">
                <VertixGlyph />
              </span>
              <div className="min-w-0">
              <p className="vertix-wordmark truncate text-sm font-semibold">
                {projectName ?? "Vertix"}
              </p>
              <p className="hidden text-xs text-muted-foreground sm:block">
                {projectId ? "Project workspace" : "Your AI assistant"}
              </p>
              </div>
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
                      sendPrompt(suggestion.prompt, [], suggestion.askUserFirst)
                    }
                  />
                </EmptyContent>
              </Empty>
            </div>
          ) : (
            <MessageScrollerProvider autoScroll>
              <MessageScroller className="flex-1">
                <MessageScrollerViewport>
                  <MessageScrollerContent className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 sm:px-6">
                    {messages.map((message) => (
                      <MessageScrollerItem
                        key={message.id}
                        messageId={message.id}
                        scrollAnchor={message.role === "user"}
                      >
                        <ChatMessage
                          message={message}
                          isStreaming={isBusy && message.id === lastMessage?.id}
                          onToolApproval={respondToToolApproval}
                          onQuestionSubmit={submitTextQuestionnaire}
                          onRetry={
                            !isBusy && message.id === lastMessage?.id
                              ? () =>
                                  regenerate({
                                    messageId: message.id,
                                    body: {
                                      model: effectiveModel,
                                      agentMode: agentModeEnabled,
                                      conversationId: activeConversationId,
                                      ...(projectId ? { projectId } : {}),
                                      pluginIds: activePluginIds,
                                      parallelSearchEnabled,
                                      codeExecutionEnabled,
                                      canvasEnabled,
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
                              <TraceLine>
                                <TraceIcon>
                                  <GridFullWaveLoader
                                        dotSize={2}
                                              gap={2}
                                                    speed={2.6}
                                                        color="#c0c0c0"
                                                                bloom
                                                                                                />
                                </TraceIcon>
                                <TraceTitle>Working</TraceTitle>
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
                              model: effectiveModel,
                              agentMode: agentModeEnabled,
                              conversationId: activeConversationId,
                              ...(projectId ? { projectId } : {}),
                              pluginIds: activePluginIds,
                              parallelSearchEnabled,
                              codeExecutionEnabled,
                              canvasEnabled,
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
              model={effectiveModel}
              onModelChange={setModel}
              isBusy={isBusy}
              userId={user?.id ?? null}
              onRequireAuth={() => router.push("/login")}
              githubConnectionResult={githubConnectionResult}
              googleConnectionResult={googleConnectionResult}
              notionConnectionResult={notionConnectionResult}
              parallelSearchEnabled={parallelSearchEnabled}
              parallelSearchConfigured={parallelSearchConfigured}
              webSearchEnabled={webSearchEnabled}
              webSearchConfigured={webSearchConfigured}
              codeExecutionEnabled={codeExecutionEnabled}
              codeExecutionConfigured={codeExecutionConfigured}
              agentModeEnabled={agentModeEnabled}
              agentModeConfigured={agentModeConfigured}
              onAgentModeEnabledChange={setAgentModeEnabled}
              canvasEnabled={canvasEnabled}
              onCanvasEnabledChange={setCanvasEnabled}
              onCodeExecutionEnabledChange={setCodeExecutionEnabled}
              onParallelSearchEnabledChange={setParallelSearchEnabled}
              onWebSearchEnabledChange={setWebSearchEnabled}
              isPluginDialogOpen={isPluginDialogOpen}
              onPluginDialogOpenChange={(open) => setIsPluginDialogOpen(open)}
              onSubmit={(
                text,
                files,
                pluginIds,
                useParallelSearch,
                useWebSearch,
                useCodeExecution,
                useAgentMode,
                useCanvas
              ) =>
                sendPrompt(
                  text,
                  files,
                  false,
                  pluginIds,
                  useParallelSearch,
                  useWebSearch,
                  useCodeExecution,
                  useAgentMode,
                  useCanvas
                )
              }
              onStop={() => stop()}
            />
          </div>
        </div>
      </section>
    </div>
  )
}

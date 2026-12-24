"use client"

import * as React from "react"
import { useChat } from "@ai-sdk/react"
import {
  lastAssistantMessageIsCompleteWithApprovalResponses,
  lastAssistantMessageIsCompleteWithToolCalls,
} from "ai"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Dialog } from "@base-ui/react/dialog"
import {
  Check,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clock3,
  CircleHelp,
  FilePlus2Icon,
  FileTextIcon,
  FolderKanban,
  LogOut,
  MessageSquare,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Puzzle,
  Settings,
  Sparkles,
  Trash,
  X,
} from "@/components/coolicons"
import { GridFullWaveLoader } from "@/components/ui/grid-full-wave-loader"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import { deleteBulkUserChats, deleteUserChat } from "@/app/action"
import {
  resolveChatModelId,
  type GatewayModel,
} from "@/lib/models"
import { AGENT_SKILLS, type AgentSkillId } from "@/lib/agent-skills"
import { type PromptSuggestion } from "@/lib/prompt-suggestions"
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
const DESKTOP_SIDEBAR_MEDIA_QUERY = "(min-width: 768px)"
const subscribeToDesktopSidebar = (callback: () => void) => {
  const mediaQuery = window.matchMedia(DESKTOP_SIDEBAR_MEDIA_QUERY)
  mediaQuery.addEventListener("change", callback)
  return () => mediaQuery.removeEventListener("change", callback)
}
const getDesktopSidebarSnapshot = () =>
  window.matchMedia(DESKTOP_SIDEBAR_MEDIA_QUERY).matches
const getServerDesktopSidebarSnapshot = () => false

function VertixGlyph() {
  return (
    <svg viewBox="0 0 32 32" className="size-5" fill="none" aria-hidden="true">
      <path
        d="M6.5 7.5h5.2L16 20.8l4.3-13.3h5.2L16 27 6.5 7.5Z"
        fill="currentColor"
      />
      <circle cx="25.5" cy="7" r="2" fill="currentColor" />
      <circle cx="7" cy="24.5" r="1.5" fill="currentColor" opacity=".65" />
    </svg>
  )
}

function getTimeBasedGreeting(name?: string | null) {
  const hour = new Date().getHours()
  const greeting =
    hour >= 5 && hour < 12
      ? "Good morning"
      : hour >= 12 && hour < 17
        ? "Good afternoon"
        : hour >= 17 && hour < 22
          ? "Good evening"
          : "Up late"
  const firstName = name?.trim().split(/\s+/)[0]
  return firstName ? `${greeting}, ${firstName}` : greeting
}

type ChatUser = {
  id: string
  name: string
  email: string
  image: string | null
}

type ChatUsage = {
  plan: "free" | "pro" | "max"
  planName: string
  canManageBilling: boolean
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

const EMPTY_CONVERSATIONS: ConversationSummary[] = []
const EMPTY_PLUGIN_IDS: PluginId[] = []

function ConversationHistoryItem({
  conversation,
  isActive,
  isDisabled,
  isSelected,
  isSelecting,
  onOpen,
  onDelete,
  onToggleSelection,
}: {
  conversation: ConversationSummary
  isActive: boolean
  isDisabled: boolean
  isSelected: boolean
  isSelecting: boolean
  onOpen: () => void
  onDelete: () => void
  onToggleSelection: () => void
}) {
  const [menuOpen, setMenuOpen] = React.useState(false)
  const holdTimer = React.useRef<number | null>(null)
  const suppressClick = React.useRef(false)

  function clearHoldTimer() {
    if (holdTimer.current !== null) {
      window.clearTimeout(holdTimer.current)
      holdTimer.current = null
    }
  }

  function startHold(event: React.PointerEvent<HTMLButtonElement>) {
    if (isDisabled || (event.pointerType === "mouse" && event.button !== 0)) {
      return
    }

    clearHoldTimer()
    holdTimer.current = window.setTimeout(() => {
      suppressClick.current = true
      setMenuOpen(true)
    }, 550)
  }

  React.useEffect(
    () => () => {
      if (holdTimer.current !== null) {
        window.clearTimeout(holdTimer.current)
      }
    },
    []
  )

  return (
    <div className="group flex items-center gap-1">
      <button
        type="button"
        disabled={isDisabled}
        onPointerDown={startHold}
        onPointerUp={clearHoldTimer}
        onPointerCancel={clearHoldTimer}
        onPointerLeave={clearHoldTimer}
        onContextMenu={(event) => {
          event.preventDefault()
          const wasHolding = holdTimer.current !== null
          clearHoldTimer()
          if (wasHolding) suppressClick.current = true
          setMenuOpen(true)
        }}
        onClick={() => {
          if (suppressClick.current) {
            suppressClick.current = false
            return
          }
          if (isSelecting) {
            onToggleSelection()
          } else {
            onOpen()
          }
        }}
        aria-current={isActive ? "page" : undefined}
        aria-pressed={isSelecting ? isSelected : undefined}
        className={cn(
          "flex min-w-0 flex-1 touch-manipulation items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm transition-colors select-none hover:bg-muted disabled:opacity-50",
          isActive && "bg-muted font-medium text-foreground",
          isSelected && "bg-muted"
        )}
      >
        {isSelecting ? (
          <span
            className={cn(
              "flex size-4 shrink-0 items-center justify-center rounded border",
              isSelected
                ? "border-primary bg-primary text-primary-foreground"
                : "border-muted-foreground/50"
            )}
            aria-hidden="true"
          >
            {isSelected && <Check className="size-3" />}
          </span>
        ) : (
          <MessageSquare
            className="size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        )}
        <span className="truncate">{conversation.title}</span>
      </button>

      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger
          render={
            <button
              type="button"
              disabled={isDisabled}
              aria-label={`Options for ${conversation.title}`}
              className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground opacity-100 transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100"
            >
              <MoreHorizontal className="size-4" aria-hidden="true" />
            </button>
          }
        />
        <DropdownMenuContent side="right" align="start" className="w-44">
          <DropdownMenuItem onClick={onToggleSelection}>
            {isSelecting ? "Toggle selection" : "Select chat"}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={isDisabled}
            onClick={onDelete}
            variant="destructive"
          >
            <Trash aria-hidden="true" />
            Delete chat
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

function ProjectSourcesPanel({
  sources,
  isUploading,
  projectError,
  notice,
  removingSourceId,
  removeSource,
  chooseSourceFile,
}: {
  sources: ProjectSource[]
  isUploading: boolean
  projectError?: string
  notice?: string
  removingSourceId?: string | null
  removeSource?: (sourceId: string) => void
  chooseSourceFile?: () => void
}) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-semibold tracking-tight">
            Project sources
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Add files to give chats in this project searchable context.
          </p>
        </div>

        <section
          aria-label="Add a source"
          aria-busy={isUploading}
          className="mt-7 flex flex-col gap-4 rounded-xl border border-dashed bg-muted/20 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6"
        >
          <div className="flex min-w-0 items-start gap-3">
            <FilePlus2Icon
              className="mt-0.5 size-5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-sm font-medium">Add a file</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                TXT, Markdown, CSV, JSON, PDF, DOCX, XLSX, or PPTX. Up to 25 MB.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={chooseSourceFile}
            disabled={isUploading || !chooseSourceFile}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FilePlus2Icon className="size-4" aria-hidden="true" />
            {isUploading ? "Uploading…" : "Choose file"}
          </button>
        </section>

        {(projectError || notice) && (
          <p
            role={projectError ? "alert" : "status"}
            className={`mt-4 text-sm ${projectError ? "text-destructive" : "text-muted-foreground"}`}
          >
            {projectError || notice}
          </p>
        )}

        <section className="mt-8" aria-labelledby="project-sources-heading">
          <div className="flex items-baseline justify-between gap-3">
            <h2
              id="project-sources-heading"
              className="text-base font-semibold"
            >
              Your sources
            </h2>
            <span className="text-sm text-muted-foreground">
              {sources.length}
            </span>
          </div>

          {sources.length === 0 ? (
            <p className="mt-3 border-y py-8 text-sm text-muted-foreground">
              No sources yet. Choose a file above to add context to this
              project.
            </p>
          ) : (
            <ul className="mt-3 divide-y border-y">
              {sources.map((source) => (
                <li
                  key={source.id}
                  className="flex min-w-0 items-center gap-3 py-3"
                >
                  <FileTextIcon
                    className="size-5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {source.name}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {source.status === "ready" ? "Ready" : source.status}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => removeSource?.(source.id)}
                    disabled={removingSourceId === source.id || !removeSource}
                    aria-label={`Remove ${source.name}`}
                    className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash className="size-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

export function Chat({
  models,
  user,
  projectId,
  projectName,
  projectPluginIds = [],
  initialSuggestions,
  initialConversations = EMPTY_CONVERSATIONS,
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
  const hasPaidFeatures =
    initialUsage?.plan !== undefined && initialUsage.plan !== "free"
  const [model, setModel] = React.useState(models[0]?.id ?? "")
  const isDesktop = React.useSyncExternalStore(
    subscribeToDesktopSidebar,
    getDesktopSidebarSnapshot,
    getServerDesktopSidebarSnapshot
  )
  const [sidebarPreference, setSidebarPreference] = React.useState<
    boolean | null
  >(null)
  const sidebarOpen = sidebarPreference ?? isDesktop
  const setSidebarOpen = React.useCallback(
    (nextOpen: React.SetStateAction<boolean>) => {
      setSidebarPreference((currentPreference) => {
        const currentOpen = currentPreference ?? isDesktop
        return typeof nextOpen === "function"
          ? nextOpen(currentOpen)
          : nextOpen
      })
    },
    [isDesktop]
  )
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
  const [personalizedSuggestions, setPersonalizedSuggestions] = React.useState<{
    key: string
    suggestions: PromptSuggestion[]
  } | null>(null)
  const [suggestionRequest, setSuggestionRequest] = React.useState<{
    key: string
    status: "error"
    message: string
  } | null>(null)
  const [suggestionRefreshId, setSuggestionRefreshId] = React.useState(0)
  const [activeConversationId, setActiveConversationId] = React.useState<
    string | null
  >(null)
  const [storedPluginIds, setActivePluginIds] =
    React.useState<PluginId[]>(projectPluginIds)
  const activePluginIds = hasPaidFeatures ? storedPluginIds : EMPTY_PLUGIN_IDS
  const [parallelSearchEnabled, setParallelSearchEnabled] =
    React.useState(false)
  const [webSearchEnabled, setWebSearchEnabled] = React.useState(false)
  const [codeExecutionEnabled, setCodeExecutionEnabled] = React.useState(false)
  const [agentModePreference, setAgentModeEnabled] = React.useState(false)
  const agentModeEnabled = hasPaidFeatures && agentModePreference
  const [activeSkillIds, setActiveSkillIds] = React.useState<AgentSkillId[]>([])
  const [isSkillDialogOpen, setIsSkillDialogOpen] = React.useState(false)
  const [canvasEnabled, setCanvasEnabled] = React.useState(false)
  const [hiddenConversationIds, setHiddenConversationIds] = React.useState<
    string[]
  >([])
  const hiddenConversationIdSet = new Set(hiddenConversationIds)
  const conversations = initialConversations.filter(
    (conversation) => !hiddenConversationIdSet.has(conversation.id)
  )
  const [isSelectingChats, setIsSelectingChats] = React.useState(false)
  const [selectedConversationIds, setSelectedConversationIds] = React.useState<
    string[]
  >([])
  const [isDeletingChats, setIsDeletingChats] = React.useState(false)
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

  const signedInUserId = user?.id
  const suggestionRequestKey = JSON.stringify({
    userId: signedInUserId,
    projectId,
    agentModeEnabled,
    pluginIds: [...activePluginIds].sort(),
    parallelSearchEnabled,
    webSearchEnabled,
    codeExecutionEnabled,
    canvasEnabled,
    refreshId: suggestionRefreshId,
  })
  const currentSuggestions =
    personalizedSuggestions?.key === suggestionRequestKey
      ? personalizedSuggestions.suggestions
      : null
  const currentSuggestionError =
    suggestionRequest?.key === suggestionRequestKey &&
    suggestionRequest.status === "error"
      ? suggestionRequest.message
      : ""
  const suggestionsLoading =
    Boolean(user) &&
    messages.length === 0 &&
    !currentSuggestions &&
    !currentSuggestionError
  const visibleSuggestions = !user
    ? initialSuggestions
    : (currentSuggestions ?? (currentSuggestionError ? initialSuggestions : []))

  React.useEffect(() => {
    if (!signedInUserId || messages.length > 0) return

    const controller = new AbortController()
    void (async () => {
      try {
        const response = await fetch("/api/prompt-suggestions", {
          method: "POST",
          headers: { "content-type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            ...(projectId ? { projectId } : {}),
            agentMode: agentModeEnabled,
            pluginIds: activePluginIds,
            parallelSearchEnabled,
            webSearchEnabled,
            codeExecutionEnabled,
            canvasEnabled,
          }),
        })
        const result = (await response.json()) as {
          suggestions?: PromptSuggestion[]
          error?: string
        }
        if (controller.signal.aborted) return
        if (!response.ok || !result.suggestions) {
          throw new Error(
            result.error ?? "Unable to load personalized suggestions."
          )
        }
        setPersonalizedSuggestions({
          key: suggestionRequestKey,
          suggestions: result.suggestions,
        })
        setSuggestionRequest(null)
      } catch (error) {
        if (controller.signal.aborted) return
        setSuggestionRequest({
          key: suggestionRequestKey,
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "Unable to load personalized suggestions.",
        })
      }
    })()

    return () => controller.abort()
  }, [
    activePluginIds,
    agentModeEnabled,
    canvasEnabled,
    codeExecutionEnabled,
    messages.length,
    parallelSearchEnabled,
    projectId,
    suggestionRequestKey,
    signedInUserId,
    webSearchEnabled,
  ])

  function respondToToolApproval(approvalId: string, approved: boolean) {
    addToolApprovalResponse({
      id: approvalId,
      approved,
      options: {
        body: {
          model: effectiveModel,
          agentMode: agentModeEnabled,
          skillIds: activeSkillIds,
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
  const effectiveModel = resolveChatModelId({
    modelId: resolvedModel,
    agentMode: agentModeEnabled,
    canvasEnabled,
  })

  const isBusy = status === "submitted" || status === "streaming"

  const startNewChat = () => {
    onTabChange?.("chats")
    setMessages([])
    setSuggestionRefreshId((current) => current + 1)
    setActiveConversationId(null)
    setActiveSkillIds([])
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
    if (projectId && hasPaidFeatures) {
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
          model: resolveChatModelId({
            modelId: resolvedModel,
            agentMode: useAgentMode,
            canvasEnabled: useCanvas,
          }),
          agentMode: useAgentMode,
          skillIds: activeSkillIds,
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
          skillIds: activeSkillIds,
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
      onTabChange?.("chats")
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

  function toggleConversationSelection(conversationId: string) {
    setIsSelectingChats(true)
    setSelectedConversationIds((current) =>
      current.includes(conversationId)
        ? current.filter((id) => id !== conversationId)
        : [...current, conversationId]
    )
  }

  function clearActiveConversationIfDeleted(conversationIds: string[]) {
    if (
      activeConversationId &&
      conversationIds.includes(activeConversationId)
    ) {
      setActiveConversationId(null)
      setMessages([])
      setSuggestionRefreshId((current) => current + 1)
    }
  }

  async function deleteConversationFromHistory(conversationId: string) {
    setConversationError("")
    setIsDeletingChats(true)
    try {
      const result = await deleteUserChat(conversationId, projectId)
      if (!result.deleted) {
        throw new Error("This chat was not found or was already deleted.")
      }

      setHiddenConversationIds((current) =>
        current.includes(conversationId)
          ? current
          : [...current, conversationId]
      )
      setSelectedConversationIds((current) =>
        current.filter((id) => id !== conversationId)
      )
      clearActiveConversationIfDeleted([conversationId])
    } catch (error) {
      setConversationError(
        error instanceof Error ? error.message : "Unable to delete this chat."
      )
    } finally {
      setIsDeletingChats(false)
    }
  }

  async function deleteSelectedConversations() {
    if (selectedConversationIds.length === 0) return

    setConversationError("")
    setIsDeletingChats(true)
    try {
      const idsToDelete = selectedConversationIds
      const result = await deleteBulkUserChats(idsToDelete, projectId)
      if (result.deletedIds.length === 0) {
        throw new Error("None of the selected chats could be deleted.")
      }

      const deletedIds = new Set(result.deletedIds)
      setHiddenConversationIds((current) => [
        ...new Set([...current, ...result.deletedIds]),
      ])
      setSelectedConversationIds((current) =>
        current.filter((id) => !deletedIds.has(id))
      )
      clearActiveConversationIfDeleted(result.deletedIds)
      if (result.deletedIds.length === idsToDelete.length) {
        setIsSelectingChats(false)
      } else {
        setConversationError("Some selected chats could not be deleted.")
      }
    } catch (error) {
      setConversationError(
        error instanceof Error
          ? error.message
          : "Unable to delete the selected chats."
      )
    } finally {
      setIsDeletingChats(false)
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
  const welcomeTitle = hasMounted
    ? getTimeBasedGreeting(user?.name)
    : "Welcome to Vertix"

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
          "fixed inset-y-0 left-0 z-40 flex w-72 max-w-[calc(100vw_-_2.5rem)] flex-col border-r bg-background transition-transform duration-200 md:z-20",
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
            onClick={() =>
              hasPaidFeatures
                ? setIsSkillDialogOpen(true)
                : router.push("/pricing")
            }
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted"
          >
            <Sparkles
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
            Skills
            {!hasPaidFeatures && (
              <span className="ml-auto text-xs text-muted-foreground">
                Pro or Max
              </span>
            )}
            {activeSkillIds.length > 0 && (
              <span className="ml-auto text-xs text-muted-foreground">
                {activeSkillIds.length} active
              </span>
            )}
            {activeSkillIds.length === 0 && hasPaidFeatures && (
              <ChevronRight
                className="ml-auto size-4 text-muted-foreground"
                aria-hidden="true"
              />
            )}
          </button>
        </nav>

        <Dialog.Root
          open={isSkillDialogOpen}
          onOpenChange={setIsSkillDialogOpen}
        >
          <Dialog.Portal>
            <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
            <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[min(42rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-lg border bg-background p-5 shadow-2xl outline-none">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <Dialog.Title className="text-lg font-semibold">
                    Agent Skills
                  </Dialog.Title>
                  <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                    Add reusable working methods to this chat. Skills change
                    instructions, not tool permissions.
                  </Dialog.Description>
                </div>
                <Dialog.Close
                  aria-label="Close skills"
                  className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                >
                  <X className="size-4" aria-hidden="true" />
                </Dialog.Close>
              </div>

              <div className="mt-5 grid gap-2 sm:grid-cols-3">
                {AGENT_SKILLS.map((skill) => {
                  const active = activeSkillIds.includes(skill.id)
                  return (
                    <button
                      key={skill.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setActiveSkillIds((current) =>
                          active
                            ? current.filter((id) => id !== skill.id)
                            : current.length < 3
                              ? [...current, skill.id]
                              : current
                        )
                      }
                      className={cn(
                        "min-h-32 rounded-lg border p-3 text-left transition-colors",
                        active
                          ? "border-foreground bg-muted"
                          : "hover:bg-muted/60"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">
                          {skill.name}
                        </span>
                        {active && (
                          <span className="text-xs text-muted-foreground">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                        {skill.description}
                      </p>
                    </button>
                  )
                })}
              </div>

              <div className="mt-5 flex justify-end">
                <Dialog.Close className="rounded-md bg-foreground px-3 py-2 text-sm font-medium text-background">
                  Done
                </Dialog.Close>
              </div>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>

        <nav
          aria-label="Recent conversations"
          className="min-h-0 flex-1 overflow-y-auto px-3 pb-4"
        >
          {isSelectingChats && (
            <div className="mb-2 flex items-center gap-2 rounded-lg border bg-card p-2">
              <span
                className="min-w-0 flex-1 text-xs font-medium text-muted-foreground"
                aria-live="polite"
              >
                {selectedConversationIds.length} selected
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedConversationIds([])
                  setIsSelectingChats(false)
                }}
                disabled={isDeletingChats}
                className="rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={deleteSelectedConversations}
                disabled={
                  selectedConversationIds.length === 0 || isDeletingChats
                }
                className="text-destructive-foreground inline-flex items-center gap-1.5 rounded-md bg-destructive px-2 py-1.5 text-xs font-medium hover:bg-destructive/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash className="size-3.5" aria-hidden="true" />
                {isDeletingChats
                  ? "Deleting..."
                  : `Delete selected (${selectedConversationIds.length})`}
              </button>
            </div>
          )}
          <details className="group">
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
                      <ConversationHistoryItem
                        key={conversation.id}
                        conversation={conversation}
                        isActive={activeConversationId === conversation.id}
                        isDisabled={isLoadingConversation || isDeletingChats}
                        isSelected={selectedConversationIds.includes(
                          conversation.id
                        )}
                        isSelecting={isSelectingChats}
                        onOpen={() => openConversation(conversation.id)}
                        onDelete={() =>
                          deleteConversationFromHistory(conversation.id)
                        }
                        onToggleSelection={() =>
                          toggleConversationSelection(conversation.id)
                        }
                      />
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
                  {usage.planName} plan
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
              <Link
                href="/pricing"
                onClick={() => setSidebarOpen(false)}
                className="mt-3 inline-flex min-h-8 items-center rounded-md text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {usage.plan === "free" ? "Upgrade plan" : "Compare plans"}
              </Link>
            </div>
          )}

          {user ? (
            <Link
              href="/settings"
              onClick={() => setSidebarOpen(false)}
              className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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
              <ChevronRight
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </Link>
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
            <Link
              href="/settings"
              onClick={() => setSidebarOpen(false)}
              aria-label="Settings"
              className="flex h-8 items-center justify-center gap-1 rounded-lg text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
            >
              <Settings className="size-3.5" aria-hidden="true" />
              Settings
            </Link>
            <Link
              href="/help"
              onClick={() => setSidebarOpen(false)}
              aria-label="Help"
              className="flex h-8 items-center justify-center gap-1 rounded-lg text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
            >
              <CircleHelp className="size-3.5" aria-hidden="true" />
              Help
            </Link>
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

        {projectId && activeTab !== undefined && onTabChange && (
          <nav
            aria-label="Project workspace"
            className="shrink-0 border-b px-4 sm:px-6"
          >
            <div
              role="group"
              aria-label="Project views"
              className="mx-auto flex w-full max-w-4xl gap-5"
            >
              <button
                type="button"
                aria-pressed={activeTab === "chats"}
                onClick={() => onTabChange("chats")}
                className={cn(
                  "-mb-px inline-flex h-11 items-center gap-2 border-b-2 px-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  activeTab === "chats"
                    ? "border-foreground text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <MessageSquare className="size-4" aria-hidden="true" />
                Chat
              </button>
              <button
                type="button"
                aria-pressed={activeTab === "sources"}
                onClick={() => onTabChange("sources")}
                className={cn(
                  "-mb-px inline-flex h-11 items-center gap-2 border-b-2 px-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  activeTab === "sources"
                    ? "border-foreground text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <FileTextIcon className="size-4" aria-hidden="true" />
                Sources
                <span className="rounded-full bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                  {sources?.length ?? 0}
                </span>
              </button>
            </div>
          </nav>
        )}

        {projectId && activeTab === "sources" && (
          <ProjectSourcesPanel
            sources={sources ?? []}
            isUploading={isUploading ?? false}
            projectError={projectError}
            notice={notice}
            removingSourceId={removingSourceId}
            removeSource={removeSource}
            chooseSourceFile={chooseSourceFile}
          />
        )}
        <div
          style={{
            display: projectId && activeTab === "sources" ? "none" : undefined,
          }}
          className={cn(
            "mx-auto flex min-h-0 w-full flex-1 flex-col md:grid md:grid-cols-1 md:transition-[grid-template-rows] md:duration-700 md:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:md:transition-none",
            messages.length === 0
              ? "justify-center overflow-y-auto md:grid-rows-[minmax(0,1fr)_auto_minmax(0,1fr)] md:justify-normal md:overflow-hidden"
              : "md:grid-rows-[minmax(0,1fr)_auto_minmax(0,0fr)]"
          )}
        >
          {messages.length === 0 ? (
            <div className="flex w-full items-center justify-center px-4 py-4 sm:px-6 md:hidden">
              <Empty className="max-w-3xl flex-none gap-3 px-3 py-4 sm:gap-4 sm:px-6">
                <EmptyHeader>
                  <EmptyTitle className="text-2xl font-semibold sm:text-3xl">
                    {welcomeTitle}
                  </EmptyTitle>
                  <EmptyDescription>
                    I&apos;m Vertix. Ask anything or choose a prompt to get
                    started.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  {suggestionsLoading && (
                    <div
                      className="flex flex-wrap justify-center gap-2"
                      role="status"
                      aria-label="Loading personalized suggestions"
                    >
                      <span className="sr-only">
                        Personalizing suggestions…
                      </span>
                      {[28, 36, 24, 32].map((width, index) => (
                        <span
                          key={`${width}-${index}`}
                          aria-hidden="true"
                          className="h-8 rounded-full border bg-muted motion-safe:animate-pulse"
                          style={{ width: `${width * 4}px` }}
                        />
                      ))}
                    </div>
                  )}
                  {!suggestionsLoading && visibleSuggestions.length > 0 && (
                    <Suggestions
                      suggestions={visibleSuggestions}
                      onSelect={(suggestion) =>
                        sendPrompt(
                          suggestion.prompt,
                          [],
                          suggestion.askUserFirst
                        )
                      }
                    />
                  )}
                  {currentSuggestionError && (
                    <p className="text-xs text-destructive" role="alert">
                      {currentSuggestionError} Showing starter suggestions
                      instead.
                    </p>
                  )}
                </EmptyContent>
              </Empty>
            </div>
          ) : (
            <MessageScrollerProvider autoScroll>
              <MessageScroller className="flex-1">
                <MessageScrollerViewport>
                  <MessageScrollerContent className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:px-6">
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

          <div className="mx-auto flex w-full max-w-4xl flex-col gap-2 px-4 pb-4 sm:px-6 sm:pb-6 md:col-start-1 md:row-start-2 lg:px-8">
            {(error || conversationError) && (
              <Alert variant="destructive">
                <AlertTitle>Request failed</AlertTitle>
                <AlertDescription>
                  {conversationError || error?.message}
                </AlertDescription>
              </Alert>
            )}
            <PromptForm
              key={hasPaidFeatures ? "paid" : "free"}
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
              paidFeaturesEnabled={hasPaidFeatures}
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
            {messages.length === 0 && (
              <div className="hidden justify-center pb-1 md:flex">
                {suggestionsLoading && (
                  <p
                    className="text-xs text-muted-foreground"
                    role="status"
                    aria-label="Loading personalized suggestions"
                  >
                    Preparing suggestions…
                  </p>
                )}
                {!suggestionsLoading && visibleSuggestions.length > 0 && (
                  <Suggestions
                    suggestions={visibleSuggestions}
                    onSelect={(suggestion) =>
                      sendPrompt(
                        suggestion.prompt,
                        [],
                        suggestion.askUserFirst
                      )
                    }
                  />
                )}
                {currentSuggestionError && (
                  <p className="text-xs text-destructive" role="alert">
                    {currentSuggestionError} Showing starter suggestions
                    instead.
                  </p>
                )}
              </div>
            )}
          </div>
          <div aria-hidden="true" className="hidden min-h-0 md:block" />
        </div>
      </section>
    </div>
  )
}

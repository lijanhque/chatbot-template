"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AppWindowIcon,
  ArrowUpIcon,
  BotIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleDotIcon,
  FileIcon,
  FolderGit2Icon,
  GitPullRequestIcon,
  GlobeIcon,
  SearchIcon,
  TerminalIcon,
  XIcon,
  Loader2,
  Slack,
  siDiscord,
  siFigma,
  siGithub,
  siNotion,
  type Coolicon,
} from "@/components/coolicons"
import type { FileUIPart } from "ai"
import { Dialog } from "@base-ui/react/dialog"
import { Popover } from "@base-ui/react/popover"
import { siGoogledrive, siJira } from "simple-icons"
import type { SimpleIcon } from "simple-icons"

import { type GatewayModel } from "@/lib/models"
import { cn } from "@/lib/utils"
import { type PluginId } from "@/tools"
import { ModelSelect } from "@/components/model-select"
import { ToolDrawer, ToolDrawerTrigger } from "@/components/parts/tool-drawer"
import { Button } from "@/components/ui/button"
import {
  Attachment,
  AttachmentAction,
  AttachmentContent,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
} from "@/components/ui/attachment"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group"

const githubPlugins = [
  {
    id: "github-issues",
    name: "Issue triage",
    description: "Search, label, and summarize repository issues.",
    icon: CircleDotIcon,
  },
  {
    id: "github-pull-requests",
    name: "Pull request reviews",
    description: "Review changes and track pull request status.",
    icon: GitPullRequestIcon,
  },
  {
    id: "github-repositories",
    name: "Repository insights",
    description: "Explore repository files, branches, and commits.",
    icon: FolderGit2Icon,
  },
] as const

const googlePlugins = [
  {
    id: "google-docs",
    name: "Google Docs",
    description: "Read, create, or append text to your documents.",
    icon: FileIcon,
  },
  {
    id: "google-sheets",
    name: "Google Sheets",
    description: "Read, create, update, or append spreadsheet data.",
    icon: FileIcon,
  },
] as const

const notionPlugins = [
  {
    id: "notion",
    name: "Notion workspace",
    description: "Search, read, and update your Notion pages and databases.",
    icon: FileIcon,
  },
] as const

const pluginTools = [...githubPlugins, ...googlePlugins, ...notionPlugins]

const googleIntegrations = ["google-docs", "google-sheets"] as const
const notionIntegrations = ["notion"] as const

const integrations = [
  {
    id: "github",
    name: "GitHub",
    description:
      "Search issues, review pull requests, and explore repositories.",
    logo: siGithub,
    available: true,
  },
  {
    id: "google-docs",
    name: "Google Docs",
    description: "Read, create, and update your Google Docs.",
    logo: siGoogledrive,
    available: true,
  },
  {
    id: "google-sheets",
    name: "Google Sheets",
    description: "Read and update your Google Sheets.",
    logo: siGoogledrive,
    available: true,
  },
  {
    id: "slack",
    name: "Slack",
    description: "Bring team conversations into your workspace.",
    available: false,
  },
  {
    id: "notion",
    name: "Notion",
    description: "Search, read, and update your Notion pages and databases.",
    logo: siNotion,
    available: true,
  },
  {
    id: "google-drive",
    name: "Google Drive",
    description: "Find and use files from Google Drive.",
    logo: siGoogledrive,
    available: false,
  },
  {
    id: "jira",
    name: "Jira",
    description: "Work with issues and projects in Jira.",
    logo: siJira,
    available: false,
  },
  {
    id: "discord",
    name: "Discord",
    description: "Connect your Discord communities and conversations.",
    logo: siDiscord,
    available: false,
  },
  {
    id: "figma",
    name: "Figma",
    description: "Explore your Figma designs and files.",
    logo: siFigma,
    available: false,
  },
] as const

type IntegrationId =
  | "github"
  | "google-docs"
  | "google-sheets"
  | "slack"
  | "notion"
  | "google-drive"
  | "jira"
  | "discord"
  | "figma"

const cooliconIntegrationLogos: Partial<Record<IntegrationId, Coolicon>> = {
  github: siGithub,
  notion: siNotion,
  discord: siDiscord,
  figma: siFigma,
}

const simpleIconIntegrationLogos: Partial<Record<IntegrationId, SimpleIcon>> = {
  "google-docs": siGoogledrive,
  "google-sheets": siGoogledrive,
  "google-drive": siGoogledrive,
  jira: siJira,
}

function IntegrationLogo({
  integrationId,
  name,
}: {
  integrationId: IntegrationId
  name: string
}) {
  const CooliconLogo = cooliconIntegrationLogos[integrationId]
  if (CooliconLogo) {
    return <CooliconLogo size={20} title={`${name} logo`} />
  }

  const logo = simpleIconIntegrationLogos[integrationId]
  if (!logo) {
    return <Slack className="size-5" aria-hidden="true" />
  }

  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5"
      fill={`#${logo.hex}`}
      aria-label={`${name} logo`}
      role="img"
    >
      <path d={logo.path} />
    </svg>
  )
}

type GitHubInstallation = {
  installationId: string
  accountLogin: string
  accountType: string
  repositorySelection: string
  connectedAt: string
}

const githubConnectionErrors: Record<string, string> = {
  not_configured:
    "GitHub is not configured yet. Add the GitHub App environment variables and try again.",
  not_signed_in: "Sign in again before finishing the GitHub connection.",
  invalid_state:
    "The GitHub setup link expired or could not be verified. Please try again.",
  approval_required:
    "Your GitHub organization administrator must approve this app installation.",
  installation_cancelled: "GitHub installation was cancelled.",
  invalid_installation:
    "GitHub returned an invalid installation. Please try connecting again.",
  verification_failed:
    "We could not verify this installation with GitHub. Check the GitHub App configuration and try again.",
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function isGitHubInstallation(value: unknown): value is GitHubInstallation {
  return (
    isRecord(value) &&
    typeof value.installationId === "string" &&
    /^\d{1,20}$/.test(value.installationId) &&
    typeof value.accountLogin === "string" &&
    (value.accountType === "User" || value.accountType === "Organization") &&
    (value.repositorySelection === "all" ||
      value.repositorySelection === "selected") &&
    typeof value.connectedAt === "string"
  )
}

function getGitHubConnectionError(result: string) {
  return Object.prototype.hasOwnProperty.call(githubConnectionErrors, result)
    ? githubConnectionErrors[result]
    : "GitHub connection could not be completed."
}

type GoogleConnection = {
  email: string
  connectedAt: string
}

const googleConnectionErrors: Record<string, string> = {
  not_configured:
    "Google OAuth is unavailable in the server process. Confirm GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, BETTER_AUTH_SECRET, and BETTER_AUTH_URL are configured there, then restart the app or redeploy.",
  not_signed_in: "Sign in again before finishing the Google connection.",
  invalid_state:
    "The Google authorization expired or did not match this app's origin. Start again from Plugins and verify BETTER_AUTH_URL matches the app URL.",
  authorization_cancelled: "Google authorization was cancelled.",
  missing_code:
    "Google did not return an authorization code. Please try again.",
  missing_refresh_token:
    "Google did not return a refresh token. Reconnect and approve access again.",
  connection_failed:
    "Google connection could not be completed. Check the OAuth configuration and try again.",
}

function isGoogleConnection(value: unknown): value is GoogleConnection {
  return (
    isRecord(value) &&
    typeof value.email === "string" &&
    typeof value.connectedAt === "string"
  )
}

type NotionConnection = {
  connectedAt: string
}

function isNotionConnection(value: unknown): value is NotionConnection {
  return isRecord(value) && typeof value.connectedAt === "string"
}

const notionConnectionErrors: Record<string, string> = {
  not_configured:
    "Notion MCP OAuth could not read BETTER_AUTH_SECRET or determine a trusted app origin. Configure them on the server and restart the app.",
  not_signed_in: "Sign in again before finishing the Notion connection.",
  invalid_state:
    "The Notion authorization expired or did not match this app's origin. Start again from Plugins and verify BETTER_AUTH_URL matches the app URL.",
  authorization_cancelled: "Notion authorization was cancelled.",
  missing_code:
    "Notion did not return an authorization code. Please try again.",
  connection_failed:
    "Notion MCP authorization could not be completed. Please try connecting again.",
}

type PendingAttachment = {
  id: string
  filename: string
  mediaType: string
  // Local blob: URL for instant image preview while uploading.
  previewUrl: string | null
  // Vercel Blob URL returned by /api/upload once the upload finishes.
  url: string | null
  status: "uploading" | "done"
}

export function PromptForm({
  models,
  model,
  onModelChange,
  isBusy,
  userId,
  onRequireAuth,
  githubConnectionResult,
  googleConnectionResult,
  notionConnectionResult,
  parallelSearchEnabled,
  parallelSearchConfigured,
  onParallelSearchEnabledChange,
  webSearchEnabled,
  webSearchConfigured,
  onWebSearchEnabledChange,
  codeExecutionEnabled,
  codeExecutionConfigured,
  onCodeExecutionEnabledChange,
  agentModeEnabled,
  agentModeConfigured,
  paidFeaturesEnabled,
  onAgentModeEnabledChange,
  canvasEnabled,
  onCanvasEnabledChange,
  isPluginDialogOpen,
  onPluginDialogOpenChange,
  selectedPluginIds: selectedPluginIdsProp,
  onSelectedPluginIdsChange,
  onSubmit,
  onStop,
}: {
  models: GatewayModel[]
  model: string
  onModelChange: (model: string) => void
  isBusy: boolean
  userId: string | null
  onRequireAuth: () => void
  githubConnectionResult?: string | null
  googleConnectionResult?: string | null
  notionConnectionResult?: string | null
  selectedPluginIds?: PluginId[]
  onSelectedPluginIdsChange?: (pluginIds: PluginId[]) => void
  parallelSearchEnabled: boolean
  parallelSearchConfigured: boolean
  onParallelSearchEnabledChange: (enabled: boolean) => void
  webSearchEnabled: boolean
  webSearchConfigured: boolean
  onWebSearchEnabledChange: (enabled: boolean) => void
  codeExecutionEnabled: boolean
  codeExecutionConfigured: boolean
  onCodeExecutionEnabledChange: (enabled: boolean) => void
  agentModeEnabled: boolean
  agentModeConfigured: boolean
  paidFeaturesEnabled: boolean
  onAgentModeEnabledChange: (enabled: boolean) => void
  canvasEnabled: boolean
  onCanvasEnabledChange: (enabled: boolean) => void
  isPluginDialogOpen: boolean
  onPluginDialogOpenChange: (open: boolean) => void
  onSubmit: (
    text: string,
    files: FileUIPart[],
    pluginIds: PluginId[],
    parallelSearchEnabled: boolean,
    webSearchEnabled: boolean,
    codeExecutionEnabled: boolean,
    agentMode: boolean,
    canvasEnabled: boolean
  ) => void
  onStop: () => void
}) {
  const router = useRouter()
  const [input, setInput] = React.useState("")
  const [toolDrawerOpen, setToolDrawerOpen] = React.useState(false)
  const toolPopoverHandle = React.useMemo(() => Popover.createHandle(), [])
  const [pendingFiles, setPendingFiles] = React.useState<PendingAttachment[]>(
    []
  )
  const [fileError, setFileError] = React.useState("")
  const pendingFilesRef = React.useRef<PendingAttachment[]>([])
  const isUploading = pendingFiles.some((file) => file.status === "uploading")
  const completedFiles: FileUIPart[] = pendingFiles.flatMap((file) =>
    file.status === "done" && file.url
      ? [
          {
            type: "file" as const,
            url: file.url,
            mediaType: file.mediaType,
            filename: file.filename,
          },
        ]
      : []
  )
  const [localSelectedPluginIds, setLocalSelectedPluginIds] = React.useState<
    PluginId[]
  >([])
  const selectedPluginIds = selectedPluginIdsProp ?? localSelectedPluginIds
  const setSelectedPluginIds = (update: React.SetStateAction<PluginId[]>) => {
    const next =
      typeof update === "function" ? update(selectedPluginIds) : update
    if (onSelectedPluginIdsChange) {
      onSelectedPluginIdsChange(next)
    } else {
      setLocalSelectedPluginIds(next)
    }
  }
  const [selectedIntegrationId, setSelectedIntegrationId] =
    React.useState<IntegrationId | null>(null)
  const [pluginSearch, setPluginSearch] = React.useState("")
  const [githubConfigured, setGithubConfigured] = React.useState(false)
  const [githubInstallations, setGithubInstallations] = React.useState<
    GitHubInstallation[]
  >([])
  const [isLoadingGithubStatus, setIsLoadingGithubStatus] =
    React.useState(false)
  const [disconnectingInstallationId, setDisconnectingInstallationId] =
    React.useState<string | null>(null)
  const [googleConfigured, setGoogleConfigured] = React.useState(false)
  const [googleConnection, setGoogleConnection] =
    React.useState<GoogleConnection | null>(null)
  const [isLoadingGoogleStatus, setIsLoadingGoogleStatus] =
    React.useState(false)
  const [isDisconnectingGoogle, setIsDisconnectingGoogle] =
    React.useState(false)
  const [notionConfigured, setNotionConfigured] = React.useState(false)
  const [notionConnection, setNotionConnection] =
    React.useState<NotionConnection | null>(null)
  const [isLoadingNotionStatus, setIsLoadingNotionStatus] =
    React.useState(false)
  const [isDisconnectingNotion, setIsDisconnectingNotion] =
    React.useState(false)

  const [notionConnectionError, setNotionConnectionError] = React.useState(
    notionConnectionResult && notionConnectionResult !== "connected"
      ? getNotionConnectionError(notionConnectionResult)
      : ""
  )
  const [notionConnectionNotice, setNotionConnectionNotice] = React.useState(
    notionConnectionResult === "connected"
      ? "Notion is connected. Select the Notion workspace tool below."
      : ""
  )
  const [googleConnectionError, setGoogleConnectionError] = React.useState(
    googleConnectionResult && googleConnectionResult !== "connected"
      ? getGoogleConnectionError(googleConnectionResult)
      : ""
  )
  const [googleConnectionNotice, setGoogleConnectionNotice] = React.useState(
    googleConnectionResult === "connected"
      ? "Google is connected. Select Google Docs or Google Sheets tools below."
      : ""
  )
  const [githubConnectionError, setGithubConnectionError] = React.useState(
    githubConnectionResult && githubConnectionResult !== "connected"
      ? getGitHubConnectionError(githubConnectionResult)
      : ""
  )
  const [githubConnectionNotice, setGithubConnectionNotice] = React.useState(
    githubConnectionResult === "connected"
      ? "GitHub is connected. Choose repositories and permissions in GitHub App settings."
      : ""
  )
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    pendingFilesRef.current = pendingFiles
  }, [pendingFiles])

  // Revoke local preview URLs when the form unmounts.
  React.useEffect(
    () => () => {
      for (const file of pendingFilesRef.current) {
        if (file.previewUrl) URL.revokeObjectURL(file.previewUrl)
      }
    },
    []
  )

  React.useEffect(() => {
    if (!isPluginDialogOpen || !userId) return

    let cancelled = false
    async function loadGitHubStatus() {
      setIsLoadingGithubStatus(true)
      try {
        const response = await fetch("/api/integrations/github", {
          cache: "no-store",
        })
        const result: unknown = await response.json().catch(() => null)

        if (
          !response.ok ||
          !isRecord(result) ||
          typeof result.configured !== "boolean" ||
          !Array.isArray(result.installations) ||
          !result.installations.every(isGitHubInstallation)
        ) {
          const message =
            isRecord(result) && typeof result.error === "string"
              ? result.error
              : "Unable to load GitHub connection status."
          throw new Error(message)
        }

        if (!cancelled) {
          setGithubConfigured(result.configured)
          setGithubInstallations(result.installations)
        }
      } catch (error) {
        if (!cancelled) {
          setGithubConnectionError(
            error instanceof Error
              ? error.message
              : "Unable to load GitHub connection status."
          )
        }
      } finally {
        if (!cancelled) setIsLoadingGithubStatus(false)
      }
    }

    void loadGitHubStatus()
    return () => {
      cancelled = true
    }
  }, [isPluginDialogOpen, userId])

  React.useEffect(() => {
    if (!isPluginDialogOpen || !userId) return

    let cancelled = false
    async function loadGoogleStatus() {
      setIsLoadingGoogleStatus(true)
      try {
        const response = await fetch("/api/integrations/google", {
          cache: "no-store",
        })
        const result: unknown = await response.json().catch(() => null)
        const connection =
          isRecord(result) && result.connection === null
            ? null
            : isRecord(result) && isGoogleConnection(result.connection)
              ? result.connection
              : undefined
        if (
          !response.ok ||
          !isRecord(result) ||
          typeof result.configured !== "boolean" ||
          connection === undefined
        ) {
          const message =
            isRecord(result) && typeof result.error === "string"
              ? result.error
              : "Unable to load Google connection status."
          throw new Error(message)
        }

        if (!cancelled) {
          setGoogleConfigured(result.configured)
          setGoogleConnection(connection)
        }
      } catch (error) {
        if (!cancelled) {
          setGoogleConnectionError(
            error instanceof Error
              ? error.message
              : "Unable to load Google connection status."
          )
        }
      } finally {
        if (!cancelled) setIsLoadingGoogleStatus(false)
      }
    }

    void loadGoogleStatus()
    return () => {
      cancelled = true
    }
  }, [isPluginDialogOpen, userId])

  React.useEffect(() => {
    if (!isPluginDialogOpen || !userId) return

    let cancelled = false
    async function loadNotionStatus() {
      setIsLoadingNotionStatus(true)
      try {
        const response = await fetch("/api/integrations/notion", {
          cache: "no-store",
        })
        const result: unknown = await response.json().catch(() => null)
        const connection =
          isRecord(result) && result.connection === null
            ? null
            : isRecord(result) && isNotionConnection(result.connection)
              ? result.connection
              : undefined
        if (
          !response.ok ||
          !isRecord(result) ||
          typeof result.configured !== "boolean" ||
          connection === undefined
        ) {
          const message =
            isRecord(result) && typeof result.error === "string"
              ? result.error
              : "Unable to load Notion connection status."
          throw new Error(message)
        }

        if (!cancelled) {
          setNotionConfigured(result.configured)
          setNotionConnection(connection)
          if (result.configured) {
            setNotionConnectionError((current) =>
              current === notionConnectionErrors.not_configured ||
              current ===
                "Notion OAuth is not configured. Set BETTER_AUTH_SECRET and a valid BETTER_AUTH_URL on the server."
                ? ""
                : current
            )
          }
        }
      } catch (error) {
        if (!cancelled) {
          setNotionConnectionError(
            error instanceof Error
              ? error.message
              : "Unable to load Notion connection status."
          )
        }
      } finally {
        if (!cancelled) setIsLoadingNotionStatus(false)
      }
    }

    void loadNotionStatus()
    return () => {
      cancelled = true
    }
  }, [isPluginDialogOpen, userId])

  function handleSubmit(event?: React.FormEvent) {
    event?.preventDefault()
    const text = input.trim()
    if (
      (!text &&
        completedFiles.length === 0 &&
        selectedPluginIds.length === 0) ||
      isBusy ||
      isUploading
    )
      return

    const submittedText = text || "Use the selected plugins to help me."

    onSubmit(
      submittedText,
      completedFiles,
      selectedPluginIds,
      parallelSearchEnabled,
      webSearchEnabled,
      codeExecutionEnabled,
      agentModeEnabled,
      canvasEnabled
    )
    setInput("")
    for (const file of pendingFiles) {
      if (file.previewUrl) URL.revokeObjectURL(file.previewUrl)
    }
    setPendingFiles([])
    setFileError("")
  }

  function togglePlugin(pluginId: PluginId) {
    if (!paidFeaturesEnabled && !selectedPluginIds.includes(pluginId)) {
      router.push("/pricing")
      return
    }

    setSelectedPluginIds((currentIds) => {
      if (currentIds.includes(pluginId)) {
        return currentIds.filter((id) => id !== pluginId)
      }
      if (currentIds.length >= 3) return currentIds
      return [...currentIds, pluginId]
    })
  }

  function connectGitHub(event: React.MouseEvent<HTMLAnchorElement>) {
    if (!userId) {
      event.preventDefault()
      onRequireAuth()
      return
    }
    if (!githubConfigured) {
      event.preventDefault()
      setGithubConnectionError(
        "GitHub App credentials are not configured on the server."
      )
      return
    }

    setGithubConnectionError("")
  }

  function getGoogleConnectionError(result: string) {
    return Object.prototype.hasOwnProperty.call(googleConnectionErrors, result)
      ? googleConnectionErrors[result]
      : "Google connection could not be completed."
  }

  function connectGoogle(event: React.MouseEvent<HTMLAnchorElement>) {
    if (!userId) {
      event.preventDefault()
      onRequireAuth()
      return
    }
    if (!googleConfigured) {
      event.preventDefault()
      setGoogleConnectionError(
        "Google OAuth credentials are not configured on the server."
      )
      return
    }
    setGoogleConnectionError("")
  }

  function getNotionConnectionError(result: string) {
    return Object.prototype.hasOwnProperty.call(notionConnectionErrors, result)
      ? notionConnectionErrors[result]
      : "Notion connection could not be completed."
  }

  function connectNotion(event: React.MouseEvent<HTMLAnchorElement>) {
    if (!userId) {
      event.preventDefault()
      onRequireAuth()
      return
    }
    if (!notionConfigured) {
      event.preventDefault()
      setNotionConnectionError(notionConnectionErrors.not_configured)
      return
    }
    setNotionConnectionError("")
  }

  async function disconnectNotion() {
    setIsDisconnectingNotion(true)
    setNotionConnectionError("")

    try {
      const response = await fetch("/api/integrations/notion", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ disconnect: true }),
      })
      const result: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        const message =
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "Unable to disconnect Notion."
        throw new Error(message)
      }

      setNotionConnection(null)
      setSelectedPluginIds((current) => current.filter((id) => id !== "notion"))
      setNotionConnectionNotice(
        "Notion was disconnected from this app. Remove the app in Notion settings to revoke its authorization."
      )
    } catch (error) {
      setNotionConnectionError(
        error instanceof Error ? error.message : "Unable to disconnect Notion."
      )
    } finally {
      setIsDisconnectingNotion(false)
    }
  }

  async function disconnectGoogle() {
    setIsDisconnectingGoogle(true)
    setGoogleConnectionError("")

    try {
      const response = await fetch("/api/integrations/google", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ disconnect: true }),
      })
      const result: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        const message =
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "Unable to disconnect Google."
        throw new Error(message)
      }

      setGoogleConnection(null)
      setSelectedPluginIds((current) =>
        current.filter((id) => id !== "google-docs" && id !== "google-sheets")
      )
      setGoogleConnectionNotice(
        isRecord(result) && result.revoked === false
          ? "Google was disconnected from this app, but remote revocation failed. Remove the app from your Google Account settings to revoke access."
          : "Google was disconnected and its saved authorization was revoked."
      )
    } catch (error) {
      setGoogleConnectionError(
        error instanceof Error ? error.message : "Unable to disconnect Google."
      )
    } finally {
      setIsDisconnectingGoogle(false)
    }
  }

  async function disconnectGitHub(installationId: string) {
    setDisconnectingInstallationId(installationId)
    setGithubConnectionError("")

    try {
      const response = await fetch("/api/integrations/github", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ installationId }),
      })
      const result: unknown = await response.json().catch(() => null)

      if (!response.ok) {
        const message =
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "Unable to disconnect this GitHub installation."
        throw new Error(message)
      }

      setGithubInstallations((current) =>
        current.filter(
          (installation) => installation.installationId !== installationId
        )
      )
      setGithubConnectionNotice(
        "GitHub was disconnected from your Vertix account. Uninstall the app in GitHub settings to revoke its repository access."
      )
    } catch (error) {
      setGithubConnectionError(
        error instanceof Error
          ? error.message
          : "Unable to disconnect this GitHub installation."
      )
    } finally {
      setDisconnectingInstallationId(null)
    }
  }

  const filteredGithubPlugins = githubPlugins.filter((plugin) =>
    `${plugin.name} ${plugin.description} github`
      .toLowerCase()
      .includes(pluginSearch.toLowerCase())
  )
  const filteredGooglePlugins = googlePlugins.filter((plugin) =>
    `${plugin.name} ${plugin.description} google`
      .toLowerCase()
      .includes(pluginSearch.toLowerCase())
  )
  const filteredNotionPlugins = notionPlugins.filter((plugin) =>
    `${plugin.name} ${plugin.description} notion`
      .toLowerCase()
      .includes(pluginSearch.toLowerCase())
  )
  const filteredIntegrations = integrations.filter((integration) =>
    `${integration.name} ${integration.description}`
      .toLowerCase()
      .includes(pluginSearch.toLowerCase())
  )
  const selectedIntegration = integrations.find(
    (integration) => integration.id === selectedIntegrationId
  )

  function removePendingAttachment(id: string) {
    const target = pendingFilesRef.current.find((file) => file.id === id)
    if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl)
    setPendingFiles((current) => current.filter((file) => file.id !== id))
  }

  async function uploadPendingAttachment(entry: {
    id: string
    file: File
    previewUrl: string | null
  }) {
    const { id, file, previewUrl } = entry
    try {
      // Upload through our own API route instead of a direct browser PUT to
      // Vercel Blob, which is blocked by CORS in some environments. The
      // route stores the file server-side and returns its public blob URL.
      const formData = new FormData()
      formData.append("file", file)
      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      })
      const result: unknown = await response.json().catch(() => null)
      const url = isRecord(result) ? result.url : undefined
      if (!response.ok || typeof url !== "string") {
        const message =
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : `Unable to upload ${file.name}.`
        throw new Error(message)
      }

      setPendingFiles((current) =>
        current.map((pending) =>
          pending.id === id
            ? {
                ...pending,
                status: "done" as const,
                url,
                mediaType:
                  isRecord(result) &&
                  typeof result.contentType === "string" &&
                  result.contentType
                    ? result.contentType
                    : pending.mediaType,
              }
            : pending
        )
      )
    } catch (error) {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
      setPendingFiles((current) =>
        current.filter((pending) => pending.id !== id)
      )
      setFileError(
        error instanceof Error
          ? error.message
          : `Unable to upload ${file.name}.`
      )
    }
  }

  function handleFilesChange(event: React.ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.currentTarget.files ?? [])
    if (selectedFiles.length === 0) return

    event.currentTarget.value = ""
    if (!userId) {
      onRequireAuth()
      return
    }

    setFileError("")
    // Show the attachments immediately with a local preview, then swap each
    // one to its Vercel Blob URL once the upload completes.
    const entries = selectedFiles.map((file) => {
      const previewUrl = file.type.startsWith("image/")
        ? URL.createObjectURL(file)
        : null
      const attachment: PendingAttachment = {
        id: crypto.randomUUID(),
        filename: file.name,
        mediaType: file.type || "application/octet-stream",
        previewUrl,
        url: null,
        status: "uploading",
      }
      return { attachment, file, previewUrl }
    })
    setPendingFiles((current) => [
      ...current,
      ...entries.map((entry) => entry.attachment),
    ])
    void Promise.all(
      entries.map((entry) =>
        uploadPendingAttachment({
          id: entry.attachment.id,
          file: entry.file,
          previewUrl: entry.previewUrl,
        })
      )
    )
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className={cn(isBusy && "input-streaming-frame")}>
        <InputGroup
          className={cn(
            "border-border/70 bg-card shadow-sm",
            isBusy && "bg-background"
          )}
        >
          {pendingFiles.length > 0 && (
            <AttachmentGroup className="w-full flex-wrap px-2.5 pt-2">
              {pendingFiles.map((attachment) => {
                const isImage = attachment.mediaType.startsWith("image/")
                // Local preview while uploading, Vercel Blob URL afterwards.
                const src = attachment.url ?? attachment.previewUrl
                return (
                  <Attachment
                    key={attachment.id}
                    state={
                      attachment.status === "uploading" ? "uploading" : "done"
                    }
                    size="sm"
                    className="max-w-56"
                  >
                    <AttachmentMedia
                      variant={isImage && src ? "image" : "icon"}
                    >
                      {isImage && src ? (
                        // Blob URLs are not covered by next.config remotePatterns
                        // validation in all cases, so use a plain img element.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={src}
                          alt={attachment.filename}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <FileIcon aria-hidden="true" />
                      )}
                    </AttachmentMedia>
                    <AttachmentContent>
                      <AttachmentTitle>{attachment.filename}</AttachmentTitle>
                    </AttachmentContent>
                    <AttachmentAction
                      type="button"
                      aria-label={`Remove ${attachment.filename}`}
                      onClick={() => removePendingAttachment(attachment.id)}
                    >
                      <XIcon />
                    </AttachmentAction>
                  </Attachment>
                )
              })}
            </AttachmentGroup>
          )}
          {(selectedPluginIds.length > 0 ||
            parallelSearchEnabled ||
            webSearchEnabled ||
            agentModeEnabled ||
            codeExecutionEnabled ||
            canvasEnabled) && (
            <div
              className="flex w-full flex-wrap items-center gap-2 px-3 pt-3"
              aria-label="Active tools and apps"
            >
              <span className="mr-0.5 text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                Active
              </span>
              {pluginTools
                .filter((plugin) => selectedPluginIds.includes(plugin.id))
                .map((plugin) => {
                  const Icon = plugin.icon
                  return (
                    <span
                      key={plugin.id}
                      className="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-primary/20 bg-primary/[0.07] px-2.5 text-xs font-medium text-foreground"
                    >
                      <Icon
                        aria-hidden="true"
                        className="size-3.5 text-primary"
                      />
                      {plugin.name}
                      <button
                        type="button"
                        aria-label={`Remove ${plugin.name}`}
                        className="ml-0.5 rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
                        onClick={() => togglePlugin(plugin.id)}
                      >
                        <XIcon aria-hidden="true" className="size-3" />
                      </button>
                    </span>
                  )
                })}
              {parallelSearchEnabled && (
                <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-sky-500/20 bg-sky-500/[0.07] px-2.5 text-xs font-medium">
                  <GlobeIcon
                    aria-hidden="true"
                    className="size-3.5 text-sky-500"
                  />{" "}
                  Web search
                  <button
                    type="button"
                    aria-label="Disable web search"
                    className="rounded-full p-0.5 text-muted-foreground hover:bg-background"
                    onClick={() => onParallelSearchEnabledChange(false)}
                  >
                    <XIcon className="size-3" />
                  </button>
                </span>
              )}
              {webSearchEnabled && (
                <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-orange-500/20 bg-orange-500/[0.07] px-2.5 text-xs font-medium">
                  <SearchIcon
                    aria-hidden="true"
                    className="size-3.5 text-orange-500"
                  />{" "}
                  Web search (Firecrawl)
                  <button
                    type="button"
                    aria-label="Disable Firecrawl search"
                    className="rounded-full p-0.5 text-muted-foreground hover:bg-background"
                    onClick={() => onWebSearchEnabledChange(false)}
                  >
                    <XIcon className="size-3" />
                  </button>
                </span>
              )}
              {agentModeEnabled && (
                <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-violet-500/20 bg-violet-500/[0.07] px-2.5 text-xs font-medium">
                  <BotIcon
                    aria-hidden="true"
                    className="size-3.5 text-violet-500"
                  />{" "}
                  Agent
                  <button
                    type="button"
                    aria-label="Disable agent mode"
                    className="rounded-full p-0.5 text-muted-foreground hover:bg-background"
                    onClick={() => onAgentModeEnabledChange(false)}
                  >
                    <XIcon className="size-3" />
                  </button>
                </span>
              )}
              {codeExecutionEnabled && (
                <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/[0.07] px-2.5 text-xs font-medium">
                  <TerminalIcon
                    aria-hidden="true"
                    className="size-3.5 text-emerald-500"
                  />{" "}
                  Python
                  <button
                    type="button"
                    aria-label="Disable Python execution"
                    className="rounded-full p-0.5 text-muted-foreground hover:bg-background"
                    onClick={() => onCodeExecutionEnabledChange(false)}
                  >
                    <XIcon className="size-3" />
                  </button>
                </span>
              )}
              {canvasEnabled && (
                <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-fuchsia-500/20 bg-fuchsia-500/[0.07] px-2.5 text-xs font-medium">
                  <AppWindowIcon
                    aria-hidden="true"
                    className="size-3.5 text-fuchsia-500"
                  />{" "}
                  Canvas
                  <button
                    type="button"
                    aria-label="Disable Canvas"
                    className="rounded-full p-0.5 text-muted-foreground hover:bg-background"
                    onClick={() => onCanvasEnabledChange(false)}
                  >
                    <XIcon className="size-3" />
                  </button>
                </span>
              )}
            </div>
          )}
          <InputGroupTextarea
            placeholder={
              agentModeEnabled
                ? "Give the agent a research task…"
                : canvasEnabled
                  ? "Describe the React component to build in Canvas…"
                  : "Send a message…"
            }
            className="max-h-52 min-h-20 overflow-y-auto px-4 py-4 leading-relaxed md:min-h-24"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              // @ opens the tool and connected-app drawer without inserting a stray character.
              if (
                event.key === "@" &&
                !event.shiftKey &&
                !event.ctrlKey &&
                !event.metaKey
              ) {
                event.preventDefault()
                setToolDrawerOpen(true)
                return
              }
              // Keep the familiar Enter-to-send behavior; Shift+Enter inserts a newline.
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault()
                handleSubmit()
              }
              if (event.key === "Escape" && toolDrawerOpen) {
                setToolDrawerOpen(false)
              }
            }}
          />
          <InputGroupAddon
            align="block-end"
            className="flex-wrap gap-x-2 gap-y-1.5 px-3 pt-2 pb-3 sm:px-4"
          >
            <ToolDrawerTrigger handle={toolPopoverHandle} />
            <div className="ml-auto flex max-w-full min-w-0 items-center gap-2">
              <ModelSelect
                models={models}
                value={model}
                onValueChange={onModelChange}
                disabled={agentModeEnabled && !canvasEnabled}
                disabledTitle={
                  agentModeEnabled && !canvasEnabled
                    ? "Agent mode uses NVIDIA Nemotron Nano"
                    : undefined
                }
              />
              {isBusy ? (
                <InputGroupButton
                  type="button"
                  size="icon-sm"
                  variant="outline"
                  aria-label="Stop generating"
                  onClick={onStop}
                >
                  <Loader2 className="animate-spin" />
                </InputGroupButton>
              ) : (
                <InputGroupButton
                  type="submit"
                  size="icon-sm"
                  variant="default"
                  aria-label="Send message"
                  disabled={
                    isUploading ||
                    (!input.trim() &&
                      completedFiles.length === 0 &&
                      selectedPluginIds.length === 0)
                  }
                >
                  <ArrowUpIcon />
                </InputGroupButton>
              )}
            </div>
          </InputGroupAddon>
          <ToolDrawer
            handle={toolPopoverHandle}
            open={toolDrawerOpen}
            onOpenChange={setToolDrawerOpen}
            parallelSearchEnabled={parallelSearchEnabled}
            parallelSearchConfigured={parallelSearchConfigured}
            onParallelSearchEnabledChange={onParallelSearchEnabledChange}
            webSearchEnabled={webSearchEnabled}
            webSearchConfigured={webSearchConfigured}
            onWebSearchEnabledChange={onWebSearchEnabledChange}
            codeExecutionEnabled={codeExecutionEnabled}
            codeExecutionConfigured={codeExecutionConfigured}
            onCodeExecutionEnabledChange={onCodeExecutionEnabledChange}
            canvasEnabled={canvasEnabled}
            onCanvasEnabledChange={onCanvasEnabledChange}
            agentModeEnabled={agentModeEnabled}
            agentModeConfigured={agentModeConfigured}
            paidFeaturesEnabled={paidFeaturesEnabled}
            onAgentModeEnabledChange={onAgentModeEnabledChange}
            onUploadFiles={() =>
              userId ? fileInputRef.current?.click() : onRequireAuth()
            }
            onManageApps={() => onPluginDialogOpenChange(true)}
          />
        </InputGroup>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.txt,.md,.csv,.json,.doc,.docx,.xlsx,.pptx"
        className="hidden"
        aria-label="Choose files to attach"
        onChange={handleFilesChange}
      />
      {isUploading && (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          Uploading attachments…
        </p>
      )}
      {fileError && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {fileError}
        </p>
      )}
      <Dialog.Root
        open={isPluginDialogOpen}
        onOpenChange={(open) => {
          onPluginDialogOpenChange(open)
          if (!open) {
            setSelectedIntegrationId(null)
            setPluginSearch("")
          }
          if (
            !open &&
            (githubConnectionResult ||
              googleConnectionResult ||
              notionConnectionResult)
          ) {
            router.replace("/")
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm data-ending-style:opacity-0 data-starting-style:opacity-0" />
          <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 flex max-h-[min(88vh,48rem)] w-[min(42rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-3xl border bg-background shadow-2xl outline-none">
            <div className="space-y-4 border-b p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <Dialog.Title className="text-xl font-semibold tracking-tight">
                    Plugins
                  </Dialog.Title>
                  <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                    {selectedIntegration
                      ? selectedIntegration.description
                      : "Browse integrations and choose one to see its connection options and tools."}
                  </Dialog.Description>
                </div>
                <Dialog.Close
                  aria-label="Close plugin marketplace"
                  className="rounded-full p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <XIcon aria-hidden="true" className="size-4" />
                </Dialog.Close>
              </div>
              {!selectedIntegration && (
                <>
                  <label className="sr-only" htmlFor="plugin-search">
                    Search plugins
                  </label>
                  <Input
                    id="plugin-search"
                    value={pluginSearch}
                    onChange={(event) => setPluginSearch(event.target.value)}
                    placeholder="Search integrations"
                    autoComplete="off"
                  />
                </>
              )}
              {!paidFeaturesEnabled && (
                <p className="rounded-lg bg-muted/70 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                  Using plugins requires a Pro or Max plan.{" "}
                  <Link
                    href="/pricing"
                    className="font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    Compare plans
                  </Link>
                </p>
              )}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
              {selectedIntegration ? (
                <section aria-labelledby="selected-integration-heading">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="mb-5 -ml-2"
                    onClick={() => {
                      setSelectedIntegrationId(null)
                      setPluginSearch("")
                    }}
                  >
                    <ChevronLeftIcon aria-hidden="true" />
                    All plugins
                  </Button>
                  <div className="mb-5 flex items-center gap-3">
                    <span className="flex size-12 items-center justify-center rounded-2xl border bg-background">
                      <IntegrationLogo
                        integrationId={selectedIntegration.id}
                        name={selectedIntegration.name}
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2
                        id="selected-integration-heading"
                        className="font-semibold"
                      >
                        {selectedIntegration.name}
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        {selectedIntegration.id === "github"
                          ? githubInstallations.length > 0
                            ? "Connected"
                            : "Disconnected"
                          : googleIntegrations.some(
                                (id) => id === selectedIntegration.id
                              )
                            ? googleConnection
                              ? `Connected as ${googleConnection.email}`
                              : "Disconnected"
                            : notionIntegrations.some(
                                  (id) => id === selectedIntegration.id
                                )
                              ? notionConnection
                                ? "Connected"
                                : "Disconnected"
                              : "Coming soon"}
                      </p>
                    </div>
                    {selectedIntegration.id === "github" && (
                      <Button
                        size="sm"
                        variant="outline"
                        render={
                          <a
                            href="/api/integrations/github/connect"
                            onClick={connectGitHub}
                          />
                        }
                        nativeButton={false}
                        disabled={
                          isLoadingGithubStatus ||
                          (Boolean(userId) && !githubConfigured)
                        }
                      >
                        {isLoadingGithubStatus
                          ? "Checking…"
                          : githubInstallations.length > 0
                            ? "Add account"
                            : "Connect"}
                      </Button>
                    )}
                    {googleIntegrations.some(
                      (id) => id === selectedIntegration.id
                    ) && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          render={
                            <a
                              href="/api/integrations/google/connect"
                              onClick={connectGoogle}
                            />
                          }
                          nativeButton={false}
                          disabled={
                            isLoadingGoogleStatus ||
                            (Boolean(userId) && !googleConfigured)
                          }
                        >
                          {isLoadingGoogleStatus
                            ? "Checking…"
                            : googleConnection
                              ? "Reconnect"
                              : "Connect"}
                        </Button>
                        {googleConnection && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isDisconnectingGoogle}
                            onClick={disconnectGoogle}
                          >
                            {isDisconnectingGoogle
                              ? "Disconnecting…"
                              : "Disconnect"}
                          </Button>
                        )}
                      </>
                    )}
                    {notionIntegrations.some(
                      (id) => id === selectedIntegration.id
                    ) && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          render={
                            <a
                              href="/api/integrations/notion/connect"
                              onClick={connectNotion}
                            />
                          }
                          nativeButton={false}
                          disabled={
                            isLoadingNotionStatus ||
                            (Boolean(userId) && !notionConfigured)
                          }
                        >
                          {isLoadingNotionStatus
                            ? "Checking…"
                            : notionConnection
                              ? "Reconnect"
                              : "Connect"}
                        </Button>
                        {notionConnection && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isDisconnectingNotion}
                            onClick={disconnectNotion}
                          >
                            {isDisconnectingNotion
                              ? "Disconnecting…"
                              : "Disconnect"}
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                  {selectedIntegration.id === "github" ? (
                    <>
                      {!userId && (
                        <p className="mb-3 text-xs text-muted-foreground">
                          Sign in to connect a GitHub account.
                        </p>
                      )}
                      {userId &&
                        !isLoadingGithubStatus &&
                        !githubConfigured && (
                          <p className="mb-3 text-xs text-muted-foreground">
                            GitHub App credentials are not configured on the
                            server.
                          </p>
                        )}
                      {githubConnectionNotice && (
                        <p
                          role="status"
                          className="mb-3 rounded-xl bg-muted p-3 text-sm text-muted-foreground"
                        >
                          {githubConnectionNotice}
                        </p>
                      )}
                      {githubConnectionError && (
                        <p
                          role="alert"
                          className="mb-3 rounded-xl bg-destructive/10 p-3 text-sm text-destructive"
                        >
                          {githubConnectionError}
                        </p>
                      )}
                      {githubInstallations.length > 0 && (
                        <div className="mb-6 space-y-2">
                          {githubInstallations.map((installation) => (
                            <div
                              key={installation.installationId}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2"
                            >
                              <div>
                                <p className="text-sm font-medium">
                                  {installation.accountLogin}
                                  <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                                    {installation.accountType}
                                  </span>
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {installation.repositorySelection === "all"
                                    ? "All repositories"
                                    : "Selected repositories"}
                                </p>
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={
                                  disconnectingInstallationId ===
                                  installation.installationId
                                }
                                onClick={() =>
                                  disconnectGitHub(installation.installationId)
                                }
                              >
                                {disconnectingInstallationId ===
                                installation.installationId
                                  ? "Disconnecting…"
                                  : "Disconnect"}
                              </Button>
                            </div>
                          ))}
                          <p className="text-xs text-muted-foreground">
                            Disconnecting removes the link from Vertix.
                            Uninstall the app in GitHub settings to revoke its
                            repository access.
                          </p>
                        </div>
                      )}
                      <div className="mb-3">
                        <h3 className="text-sm font-medium">GitHub tools</h3>
                        <p className="text-xs text-muted-foreground">
                          Choose which tools can help with your prompts.
                        </p>
                      </div>
                      <div className="grid gap-2">
                        {filteredGithubPlugins.map((plugin) => {
                          const Icon = plugin.icon
                          const isSelected = selectedPluginIds.includes(
                            plugin.id
                          )
                          const isAtLimit =
                            selectedPluginIds.length >= 3 && !isSelected

                          return (
                            <button
                              key={plugin.id}
                              type="button"
                              role="checkbox"
                              aria-checked={isSelected}
                              disabled={isAtLimit}
                              onClick={() => togglePlugin(plugin.id)}
                              className="flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-checked:border-primary aria-checked:bg-primary/5"
                            >
                              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted">
                                <Icon aria-hidden="true" className="size-4" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-medium">
                                  {plugin.name}
                                </span>
                                <span className="block text-xs text-muted-foreground">
                                  {plugin.description}
                                </span>
                              </span>
                              <span
                                aria-hidden="true"
                                className="flex size-5 shrink-0 items-center justify-center rounded-md border text-primary data-[checked=true]:border-primary data-[checked=true]:bg-primary data-[checked=true]:text-primary-foreground"
                                data-checked={isSelected ? "true" : undefined}
                              >
                                {isSelected && (
                                  <CheckIcon className="size-3.5" />
                                )}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                      {selectedPluginIds.length === 3 && (
                        <p className="mt-2 text-xs text-muted-foreground">
                          You’ve selected the maximum of 3 tools.
                        </p>
                      )}
                    </>
                  ) : googleIntegrations.some(
                      (id) => id === selectedIntegration.id
                    ) ? (
                    <>
                      {!userId && (
                        <p className="mb-3 text-xs text-muted-foreground">
                          Sign in to connect a Google account.
                        </p>
                      )}
                      {userId &&
                        !isLoadingGoogleStatus &&
                        !googleConfigured && (
                          <p className="mb-3 text-xs text-muted-foreground">
                            Google OAuth is unavailable in the server process.
                            Confirm GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET,
                            BETTER_AUTH_SECRET, and BETTER_AUTH_URL are set
                            there, then restart the app or redeploy.
                          </p>
                        )}
                      {googleConnectionNotice && (
                        <p
                          role="status"
                          className="mb-3 rounded-xl bg-muted p-3 text-sm text-muted-foreground"
                        >
                          {googleConnectionNotice}
                        </p>
                      )}
                      {googleConnectionError && (
                        <p
                          role="alert"
                          className="mb-3 rounded-xl bg-destructive/10 p-3 text-sm text-destructive"
                        >
                          {googleConnectionError}
                        </p>
                      )}
                      <div className="mb-3">
                        <h3 className="text-sm font-medium">
                          {selectedIntegration.name} tools
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          Read tools run directly; changes require your
                          approval.
                        </p>
                      </div>
                      <div className="grid gap-2">
                        {filteredGooglePlugins
                          .filter(
                            (plugin) => plugin.id === selectedIntegration.id
                          )
                          .map((plugin) => {
                            const Icon = plugin.icon
                            const isSelected = selectedPluginIds.includes(
                              plugin.id
                            )
                            const isAtLimit =
                              selectedPluginIds.length >= 3 && !isSelected

                            return (
                              <button
                                key={plugin.id}
                                type="button"
                                role="checkbox"
                                aria-checked={isSelected}
                                disabled={
                                  isAtLimit ||
                                  !googleConnection ||
                                  isLoadingGoogleStatus
                                }
                                onClick={() => togglePlugin(plugin.id)}
                                className="flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-checked:border-primary aria-checked:bg-primary/5"
                              >
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted">
                                  <Icon aria-hidden="true" className="size-4" />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-sm font-medium">
                                    {plugin.name}
                                  </span>
                                  <span className="block text-xs text-muted-foreground">
                                    {plugin.description}
                                  </span>
                                </span>
                                <span
                                  aria-hidden="true"
                                  className="flex size-5 shrink-0 items-center justify-center rounded-md border text-primary data-[checked=true]:border-primary data-[checked=true]:bg-primary data-[checked=true]:text-primary-foreground"
                                  data-checked={isSelected ? "true" : undefined}
                                >
                                  {isSelected && (
                                    <CheckIcon className="size-3.5" />
                                  )}
                                </span>
                              </button>
                            )
                          })}
                      </div>
                      {!googleConnection && (
                        <p className="mt-2 text-xs text-muted-foreground">
                          Connect Google to enable this tool.
                        </p>
                      )}
                      {selectedPluginIds.length === 3 && (
                        <p className="mt-2 text-xs text-muted-foreground">
                          You’ve selected the maximum of 3 tools.
                        </p>
                      )}
                    </>
                  ) : notionIntegrations.some(
                      (id) => id === selectedIntegration.id
                    ) ? (
                    <>
                      {!userId && (
                        <p className="mb-3 text-xs text-muted-foreground">
                          Sign in to connect a Notion workspace.
                        </p>
                      )}
                      {userId &&
                        !isLoadingNotionStatus &&
                        !notionConfigured && (
                          <p className="mb-3 text-xs text-muted-foreground">
                            Notion MCP OAuth needs BETTER_AUTH_SECRET and a
                            trusted app origin. BETTER_AUTH_URL is recommended;
                            trusted Codespaces and local origins can be detected
                            automatically. No Notion client credentials are
                            required.
                          </p>
                        )}
                      {notionConnectionNotice && (
                        <p
                          role="status"
                          className="mb-3 rounded-xl bg-muted p-3 text-sm text-muted-foreground"
                        >
                          {notionConnectionNotice}
                        </p>
                      )}
                      {notionConnectionError && (
                        <p
                          role="alert"
                          className="mb-3 rounded-xl bg-destructive/10 p-3 text-sm text-destructive"
                        >
                          {notionConnectionError}
                        </p>
                      )}
                      <div className="mb-3">
                        <h3 className="text-sm font-medium">Notion tools</h3>
                        <p className="text-xs text-muted-foreground">
                          Tools are discovered from Notion MCP. Read-only
                          actions run directly; other actions require your
                          approval. Use standard chat, not Agent mode.
                        </p>
                      </div>
                      <div className="grid gap-2">
                        {filteredNotionPlugins.map((plugin) => {
                          const Icon = plugin.icon
                          const isSelected = selectedPluginIds.includes(
                            plugin.id
                          )
                          const isAtLimit =
                            selectedPluginIds.length >= 3 && !isSelected

                          return (
                            <button
                              key={plugin.id}
                              type="button"
                              role="checkbox"
                              aria-checked={isSelected}
                              disabled={
                                isAtLimit ||
                                !notionConnection ||
                                isLoadingNotionStatus
                              }
                              onClick={() => togglePlugin(plugin.id)}
                              className="flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-checked:border-primary aria-checked:bg-primary/5"
                            >
                              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted">
                                <Icon aria-hidden="true" className="size-4" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-medium">
                                  {plugin.name}
                                </span>
                                <span className="block text-xs text-muted-foreground">
                                  {plugin.description}
                                </span>
                              </span>
                              <span
                                aria-hidden="true"
                                className="flex size-5 shrink-0 items-center justify-center rounded-md border text-primary data-[checked=true]:border-primary data-[checked=true]:bg-primary data-[checked=true]:text-primary-foreground"
                                data-checked={isSelected ? "true" : undefined}
                              >
                                {isSelected && (
                                  <CheckIcon className="size-3.5" />
                                )}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                      {!notionConnection && (
                        <p className="mt-2 text-xs text-muted-foreground">
                          Connect Notion to enable its MCP tools.
                        </p>
                      )}
                      {selectedPluginIds.length === 3 && (
                        <p className="mt-2 text-xs text-muted-foreground">
                          You’ve selected the maximum of 3 tools.
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">
                      This integration is not available yet. Its connection
                      options and tools will appear here when it is supported.
                    </p>
                  )}
                </section>
              ) : (
                <section aria-label="Available plugins">
                  <div className="grid gap-2 sm:grid-cols-2">
                    {filteredIntegrations.map((integration) => {
                      const isGoogleIntegration = googleIntegrations.some(
                        (id) => id === integration.id
                      )
                      const isNotionIntegration = notionIntegrations.some(
                        (id) => id === integration.id
                      )

                      return (
                        <div
                          key={integration.id}
                          className="flex min-w-0 items-center gap-2 rounded-2xl border p-2"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedIntegrationId(integration.id)
                            }
                            className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                          >
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border bg-background">
                              <IntegrationLogo
                                integrationId={integration.id}
                                name={integration.name}
                              />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium">
                                {integration.name}
                              </span>
                              <span className="block truncate text-xs text-muted-foreground">
                                {integration.available
                                  ? integration.description
                                  : "Coming soon"}
                              </span>
                            </span>
                            <ChevronRightIcon
                              className="size-4 shrink-0 text-muted-foreground"
                              aria-hidden="true"
                            />
                          </button>
                          {isGoogleIntegration && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                render={
                                  <a
                                    href="/api/integrations/google/connect"
                                    onClick={connectGoogle}
                                  />
                                }
                                nativeButton={false}
                                disabled={
                                  isLoadingGoogleStatus ||
                                  (Boolean(userId) && !googleConfigured)
                                }
                              >
                                {isLoadingGoogleStatus
                                  ? "Checking…"
                                  : googleConnection
                                    ? "Reconnect"
                                    : "Connect"}
                              </Button>
                              {googleConnection && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={isDisconnectingGoogle}
                                  onClick={disconnectGoogle}
                                >
                                  {isDisconnectingGoogle
                                    ? "Disconnecting…"
                                    : "Disconnect"}
                                </Button>
                              )}
                            </>
                          )}
                          {isNotionIntegration && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                render={
                                  <a
                                    href="/api/integrations/notion/connect"
                                    onClick={connectNotion}
                                  />
                                }
                                nativeButton={false}
                                disabled={
                                  isLoadingNotionStatus ||
                                  (Boolean(userId) && !notionConfigured)
                                }
                              >
                                {isLoadingNotionStatus
                                  ? "Checking…"
                                  : notionConnection
                                    ? "Reconnect"
                                    : "Connect"}
                              </Button>
                              {notionConnection && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={isDisconnectingNotion}
                                  onClick={disconnectNotion}
                                >
                                  {isDisconnectingNotion
                                    ? "Disconnecting…"
                                    : "Disconnect"}
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      )
                    })}
                  </div>
                  {filteredIntegrations.length === 0 && (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      No plugins match “{pluginSearch}”.
                    </p>
                  )}
                </section>
              )}
            </div>
            <div className="flex items-center justify-between gap-3 border-t p-4 sm:px-6">
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {selectedIntegrationId === "github"
                  ? `${selectedPluginIds.length} of 3 tools enabled`
                  : googleIntegrations.some(
                        (id) => id === selectedIntegrationId
                      )
                    ? `${selectedPluginIds.length} of 3 tools enabled`
                    : notionIntegrations.some(
                          (id) => id === selectedIntegrationId
                        )
                      ? `${selectedPluginIds.length} of 3 tools enabled`
                      : "Choose a plugin to view its tools"}
              </p>
              <Dialog.Close render={<Button type="button">Done</Button>} />
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </form>
  )
}

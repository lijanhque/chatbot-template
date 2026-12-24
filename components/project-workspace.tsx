"use client"

import * as React from "react"
import { Dialog } from "@base-ui/react/dialog"
import Link from "next/link"
import { Puzzle, X } from "@/components/coolicons"

import { Chat } from "@/components/chat"
import type { ConversationSummary } from "@/lib/chat-store"
import type { ProjectRecord } from "@/lib/projects"
import type { PromptSuggestion } from "@/lib/prompt-suggestions"
import type { GatewayModel } from "@/lib/models"
import type { PluginId } from "@/tools"

type ProjectSource = {
  id: string
  name: string
  contentType: string
  status: string
  createdAt: string
}

type ProjectUser = {
  id: string
  name: string
  email: string
  image: string | null
}

type ProjectUsage = {
  plan: "free" | "pro" | "max"
  planName: string
  canManageBilling: boolean
  tokensUsed: number
  dailyTokenLimit: number
  conversationsStartedToday: number
  dailyConversationLimit: number
}

const availableTools: { id: PluginId; name: string }[] = [
  { id: "github-issues", name: "GitHub issues" },
  { id: "github-pull-requests", name: "GitHub pull requests" },
  { id: "github-repositories", name: "GitHub repositories" },
  { id: "google-docs", name: "Google Docs" },
  { id: "google-sheets", name: "Google Sheets" },
  { id: "notion", name: "Notion" },
]

export function ProjectWorkspace({
  initialProject,
  initialSources,
  initialConversations,
  initialUsage,
  models,
  user,
  initialSuggestions,
  parallelSearchConfigured,
  codeExecutionConfigured,
  agentModeConfigured,
}: {
  initialProject: ProjectRecord
  initialSources: ProjectSource[]
  initialConversations: ConversationSummary[]
  initialUsage: ProjectUsage
  models: GatewayModel[]
  user: ProjectUser
  initialSuggestions: PromptSuggestion[]
  parallelSearchConfigured: boolean
  codeExecutionConfigured: boolean
  agentModeConfigured: boolean
}) {
  const [project, setProject] = React.useState(initialProject)
  const [sources, setSources] = React.useState(initialSources)
  const [pluginIds, setPluginIds] = React.useState<PluginId[]>(
    initialProject.pluginIds as PluginId[]
  )
  const hasPaidFeatures = initialUsage.plan !== "free"
  const [activeTab, setActiveTab] = React.useState<"chats" | "sources">("chats")
  const [isUploading, setIsUploading] = React.useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = React.useState(false)
  const [removingSourceId, setRemovingSourceId] = React.useState<string | null>(
    null
  )
  const [notice, setNotice] = React.useState("")
  const [error, setError] = React.useState("")
  const fileInput = React.useRef<HTMLInputElement>(null)

  async function saveSettings(updates: {
    memoryMode?: "sources" | "project"
    pluginIds?: PluginId[]
  }) {
    setError("")
    setNotice("")
    try {
      const response = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(updates),
      })
      const result = (await response.json()) as {
        project?: ProjectRecord
        error?: string
      }
      if (!response.ok || !result.project) {
        throw new Error(result.error ?? "Unable to save project settings.")
      }
      setProject(result.project)
      setPluginIds(result.project.pluginIds as PluginId[])
      setNotice("Project settings saved")
    } catch (saveError) {
      if (updates.pluginIds) setPluginIds(project.pluginIds as PluginId[])
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to save project settings."
      )
    }
  }

  async function uploadSource(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    setError("")
    setNotice("")
    setIsUploading(true)
    const formData = new FormData()
    formData.append("file", file)
    try {
      const response = await fetch(`/api/projects/${project.id}/sources`, {
        method: "POST",
        body: formData,
      })
      const result = (await response.json()) as {
        source?: ProjectSource
        error?: string
      }
      if (!response.ok || !result.source) {
        throw new Error(result.error ?? "Unable to upload source.")
      }
      setSources((current) => [result.source!, ...current])
      setActiveTab("sources")
      setNotice("Source added to this project")
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Unable to upload source."
      )
    } finally {
      setIsUploading(false)
    }
  }

  async function removeSource(sourceId: string) {
    setRemovingSourceId(sourceId)
    setError("")
    setNotice("")
    try {
      const response = await fetch(
        `/api/projects/${project.id}/sources/${sourceId}`,
        { method: "DELETE" }
      )
      const result = (await response.json()) as { error?: string }
      if (!response.ok)
        throw new Error(result.error ?? "Unable to remove source.")
      setSources((current) =>
        current.filter((source) => source.id !== sourceId)
      )
      setNotice("Source removed from this project")
    } catch (removeError) {
      setError(
        removeError instanceof Error
          ? removeError.message
          : "Unable to remove source."
      )
    } finally {
      setRemovingSourceId(null)
    }
  }

  function toggleTool(toolId: PluginId) {
    const next = pluginIds.includes(toolId)
      ? pluginIds.filter((currentId) => currentId !== toolId)
      : [...pluginIds, toolId]
    if (next.length > 3) {
      setError("A project can enable up to three integrations.")
      return
    }
    setPluginIds(next)
    void saveSettings({ pluginIds: next })
  }

  function chooseSourceFile() {
    setActiveTab("sources")
    fileInput.current?.click()
  }

  return (
    <>
      <input
        ref={fileInput}
        type="file"
        accept=".txt,.md,.markdown,.csv,.json,.pdf,.docx,.xlsx,.pptx"
        className="hidden"
        disabled={isUploading}
        onChange={uploadSource}
      />
      <Chat
        models={models}
        user={user}
        projectId={project.id}
        projectName={project.name}
        projectPluginIds={pluginIds}
        onProjectSettingsOpen={() => setIsSettingsOpen(true)}
        initialSuggestions={initialSuggestions}
        initialConversations={initialConversations}
        initialUsage={initialUsage}
        parallelSearchConfigured={parallelSearchConfigured}
        codeExecutionConfigured={codeExecutionConfigured}
        agentModeConfigured={agentModeConfigured}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        sources={sources}
        isUploading={isUploading}
        projectError={error}
        notice={notice}
        removingSourceId={removingSourceId}
        removeSource={removeSource}
        chooseSourceFile={chooseSourceFile}
        setIsSettingsOpen={setIsSettingsOpen}
      />
      <Dialog.Root open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] data-ending-style:opacity-0 data-starting-style:opacity-0" />
          <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 flex max-h-[min(88vh,48rem)] w-[min(38rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border bg-background shadow-2xl outline-none">
            <header className="flex shrink-0 items-start justify-between gap-4 border-b px-5 py-4 sm:px-6">
              <div>
                <Dialog.Title className="text-base font-semibold">
                  Project settings
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                  Manage this project&apos;s memory, sources, and integrations.
                </Dialog.Description>
              </div>
              <Dialog.Close
                aria-label="Close project settings"
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" aria-hidden="true" />
              </Dialog.Close>
            </header>

            <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-5 py-5 sm:px-6">
              <section aria-labelledby="project-memory-title">
                <div className="mb-3">
                  <h2 id="project-memory-title" className="text-sm font-medium">
                    Chat memory
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Choose what the assistant can recall in this project.
                  </p>
                </div>
                <select
                  value={project.memoryMode}
                  onChange={(event) =>
                    void saveSettings({
                      memoryMode: event.target.value as "sources" | "project",
                    })
                  }
                  aria-label="Project memory mode"
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="sources">Project sources only</option>
                  <option value="project">
                    Sources and chats in this project
                  </option>
                </select>
              </section>

              <section aria-labelledby="project-integrations-title">
                <div className="mb-3">
                  <h2
                    id="project-integrations-title"
                    className="text-sm font-medium"
                  >
                    Integrations
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {hasPaidFeatures
                      ? "Enable up to three connected tools for this project."
                      : "Pro or Max is required to use integrations in a project."}
                  </p>
                  {!hasPaidFeatures && (
                    <Link
                      href="/pricing"
                      className="mt-2 inline-flex text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      Compare plans
                    </Link>
                  )}
                </div>
                <div className="divide-y rounded-md border">
                  {availableTools.map((tool) => (
                    <label
                      key={tool.id}
                      className="flex min-h-11 cursor-pointer items-center gap-3 px-3 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={pluginIds.includes(tool.id)}
                        disabled={
                          (!hasPaidFeatures && !pluginIds.includes(tool.id)) ||
                          (!pluginIds.includes(tool.id) &&
                            pluginIds.length >= 3)
                        }
                        onChange={() => toggleTool(tool.id)}
                        className="size-4 accent-primary"
                      />
                      <Puzzle
                        className="size-4 text-muted-foreground"
                        aria-hidden="true"
                      />
                      {tool.name}
                    </label>
                  ))}
                </div>
              </section>

              {(notice || error) && (
                <p
                  role={error ? "alert" : "status"}
                  className={`text-sm ${error ? "text-destructive" : "text-muted-foreground"}`}
                >
                  {error || notice}
                </p>
              )}
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}

"use client"

import * as React from "react"
import { Dialog } from "@base-ui/react/dialog"
import { FilePlus2, Puzzle, Trash2, X } from "lucide-react"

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
  const [isUploading, setIsUploading] = React.useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = React.useState(false)
  const [removingSourceId, setRemovingSourceId] = React.useState<string | null>(null)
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
    try {
      const response = await fetch(
        `/api/projects/${project.id}/sources/${sourceId}`,
        { method: "DELETE" }
      )
      const result = (await response.json()) as { error?: string }
      if (!response.ok) throw new Error(result.error ?? "Unable to remove source.")
      setSources((current) => current.filter((source) => source.id !== sourceId))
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

  return (
    <>
      <Chat
        models={models}
        user={user}
        projectId={project.id}
        projectName={project.name}
        projectPluginIds={pluginIds}
        initialSuggestions={initialSuggestions}
        initialConversations={initialConversations}
        initialUsage={initialUsage}
        parallelSearchConfigured={parallelSearchConfigured}
        codeExecutionConfigured={codeExecutionConfigured}
        agentModeConfigured={agentModeConfigured}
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
                  <option value="project">Sources and chats in this project</option>
                </select>
              </section>

              <section aria-labelledby="project-sources-title">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <h2 id="project-sources-title" className="text-sm font-medium">
                      Sources
                    </h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Text, Markdown, CSV, or JSON files up to 2 MB.
                    </p>
                  </div>
                  <label className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted">
                    <FilePlus2 className="size-4" aria-hidden="true" />
                    {isUploading ? "Uploading..." : "Add source"}
                    <input
                      ref={fileInput}
                      type="file"
                      accept=".txt,.md,.markdown,.csv,.json"
                      className="sr-only"
                      disabled={isUploading}
                      onChange={uploadSource}
                    />
                  </label>
                </div>
                {sources.length === 0 ? (
                  <p className="rounded-md border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                    No sources added to this project.
                  </p>
                ) : (
                  <ul className="divide-y rounded-md border">
                    {sources.map((source) => (
                      <li
                        key={source.id}
                        className="flex min-h-12 items-center gap-3 px-3 py-2"
                      >
                        <span className="min-w-0 flex-1 truncate text-sm">
                          {source.name}
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {source.status === "ready" ? "Ready" : source.status}
                        </span>
                        <button
                          type="button"
                          aria-label={`Delete ${source.name}`}
                          title="Delete source"
                          disabled={removingSourceId === source.id}
                          onClick={() => void removeSource(source.id)}
                          className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-50"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section aria-labelledby="project-integrations-title">
                <div className="mb-3">
                  <h2 id="project-integrations-title" className="text-sm font-medium">
                    Integrations
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Enable up to three connected tools for this project.
                  </p>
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
                        disabled={!pluginIds.includes(tool.id) && pluginIds.length >= 3}
                        onChange={() => toggleTool(tool.id)}
                        className="size-4 accent-primary"
                      />
                      <Puzzle className="size-4 text-muted-foreground" aria-hidden="true" />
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
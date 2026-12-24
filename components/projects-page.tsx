"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  ChevronRight,
  FolderKanban,
  Plus,
  X,
} from "@/components/coolicons"

import type { ProjectRecord } from "@/lib/projects"

export function ProjectsPage({ initialProjects }: { initialProjects: ProjectRecord[] }) {
  const router = useRouter()
  const [projects, setProjects] = React.useState(initialProjects)
  const [isCreating, setIsCreating] = React.useState(false)
  const [name, setName] = React.useState("")
  const [memoryMode, setMemoryMode] = React.useState<"sources" | "project">("sources")
  const [error, setError] = React.useState("")
  const [isSaving, setIsSaving] = React.useState(false)

  async function createProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setIsSaving(true)
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, memoryMode }),
      })
      const result = (await response.json()) as {
        project?: ProjectRecord
        error?: string
      }
      if (!response.ok || !result.project) {
        throw new Error(result.error ?? "Unable to create project.")
      }
      setProjects((current) => [result.project!, ...current])
      router.push(`/projects/${result.project.id}`)
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : "Unable to create project."
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <main className="mx-auto flex h-full w-full max-w-5xl flex-col px-5 sm:px-8">
      <header className="flex h-16 shrink-0 items-center justify-between border-b">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to chat
        </Link>
        <button
          type="button"
          onClick={() => setIsCreating(true)}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus className="size-4" aria-hidden="true" />
          New project
        </button>
      </header>

      <section className="min-h-0 flex-1 overflow-y-auto py-10 sm:py-14">
        <div className="mb-8 max-w-2xl">
          <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Workspace</p>
          <h1 className="text-3xl font-semibold tracking-tight">Projects</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Keep conversations, source files, and connected tools together.
          </p>
        </div>

        {isCreating && (
          <form onSubmit={createProject} className="mb-8 max-w-2xl border-y py-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold">Create a project</h2>
              <button
                type="button"
                aria-label="Close project form"
                onClick={() => setIsCreating(false)}
                className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <label className="mb-4 block text-sm font-medium">
              Project name
              <input
                autoFocus
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
                required
                placeholder="e.g. Product launch"
                className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <label className="mb-4 block text-sm font-medium">
              Chat memory
              <select
                value={memoryMode}
                onChange={(event) =>
                  setMemoryMode(event.target.value as "sources" | "project")
                }
                className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="sources">Use project sources only</option>
                <option value="project">Use sources and chats in this project</option>
              </select>
            </label>
            {error && <p role="alert" className="mb-3 text-sm text-destructive">{error}</p>}
            <button
              type="submit"
              disabled={isSaving || !name.trim()}
              className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              <Plus className="size-4" aria-hidden="true" />
              {isSaving ? "Creating..." : "Create project"}
            </button>
          </form>
        )}

        {projects.length === 0 ? (
          <div className="max-w-2xl border-y py-12 text-center">
            <FolderKanban className="mx-auto mb-3 size-8 text-muted-foreground" aria-hidden="true" />
            <h2 className="text-base font-medium">No projects yet</h2>
            <p className="mt-1 text-sm text-muted-foreground">Create a project to start a focused workspace.</p>
          </div>
        ) : (
          <ul className="max-w-3xl divide-y border-y">
            {projects.map((project) => (
              <li key={project.id}>
                <Link
                  href={`/projects/${project.id}`}
                  className="group flex min-h-20 items-center gap-4 py-4"
                >
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-foreground">
                    <FolderKanban className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{project.name}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {project.memoryMode === "project"
                        ? "Sources and project chat memory"
                        : "Project sources only"}
                    </span>
                  </span>
                  <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
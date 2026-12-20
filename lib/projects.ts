import "server-only"

import { and, desc, eq, ne } from "drizzle-orm"

import { db } from "@/db"
import {
  conversations,
  messages,
  projectSources,
  projects,
} from "@/db/schema"

export const projectMemoryModes = ["sources", "project"] as const
export type ProjectMemoryMode = (typeof projectMemoryModes)[number]

export type ProjectRecord = {
  id: string
  name: string
  memoryMode: ProjectMemoryMode
  customInstructions: string | null
  pluginIds: string[]
  updatedAt: string
}

export async function listProjects(userId: string): Promise<ProjectRecord[]> {
  const rows = await db
    .select({
      id: projects.id,
      name: projects.name,
      memoryMode: projects.memoryMode,
      customInstructions: projects.customInstructions,
      pluginIds: projects.pluginIds,
      updatedAt: projects.updatedAt,
    })
    .from(projects)
    .where(eq(projects.userId, userId))
    .orderBy(desc(projects.updatedAt))

  return rows.map(toProjectRecord)
}

export async function getProject(userId: string, projectId: string) {
  const [project] = await db
    .select({
      id: projects.id,
      name: projects.name,
      memoryMode: projects.memoryMode,
      customInstructions: projects.customInstructions,
      pluginIds: projects.pluginIds,
      updatedAt: projects.updatedAt,
    })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .limit(1)

  return project ? toProjectRecord(project) : null
}

export async function createProject(
  userId: string,
  name: string,
  memoryMode: ProjectMemoryMode
) {
  const [project] = await db
    .insert(projects)
    .values({ userId, name, memoryMode })
    .returning({
      id: projects.id,
      name: projects.name,
      memoryMode: projects.memoryMode,
      customInstructions: projects.customInstructions,
      pluginIds: projects.pluginIds,
      updatedAt: projects.updatedAt,
    })

  return project ? toProjectRecord(project) : null
}

export async function updateProject(
  userId: string,
  projectId: string,
  updates: {
    name?: string
    memoryMode?: ProjectMemoryMode
    customInstructions?: string | null
    pluginIds?: string[]
  }
) {
  const [project] = await db
    .update(projects)
    .set({ ...updates, updatedAt: new Date() })
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .returning({
      id: projects.id,
      name: projects.name,
      memoryMode: projects.memoryMode,
      customInstructions: projects.customInstructions,
      pluginIds: projects.pluginIds,
      updatedAt: projects.updatedAt,
    })

  return project ? toProjectRecord(project) : null
}

export async function listProjectSources(userId: string, projectId: string) {
  return db
    .select({
      id: projectSources.id,
      name: projectSources.name,
      contentType: projectSources.contentType,
      status: projectSources.status,
      createdAt: projectSources.createdAt,
    })
    .from(projectSources)
    .where(
      and(
        eq(projectSources.userId, userId),
        eq(projectSources.projectId, projectId)
      )
    )
    .orderBy(desc(projectSources.createdAt))
}

export async function saveProjectSource(input: {
  userId: string
  projectId: string
  name: string
  url: string
  pathname: string
  contentType: string
  extractedText: string
}) {
  const [source] = await db
    .insert(projectSources)
    .values({ ...input, status: "ready" })
    .returning({
      id: projectSources.id,
      name: projectSources.name,
      contentType: projectSources.contentType,
      status: projectSources.status,
      createdAt: projectSources.createdAt,
    })
  return source
}

export async function deleteProjectSource(
  userId: string,
  projectId: string,
  sourceId: string
) {
  const [source] = await db
    .delete(projectSources)
    .where(
      and(
        eq(projectSources.userId, userId),
        eq(projectSources.projectId, projectId),
        eq(projectSources.id, sourceId)
      )
    )
    .returning({ id: projectSources.id })
  return source ?? null
}

export async function getProjectSourcePathname(
  userId: string,
  projectId: string,
  sourceId: string
) {
  const [source] = await db
    .select({ pathname: projectSources.pathname })
    .from(projectSources)
    .where(
      and(
        eq(projectSources.userId, userId),
        eq(projectSources.projectId, projectId),
        eq(projectSources.id, sourceId)
      )
    )
    .limit(1)
  return source?.pathname ?? null
}

export async function getProjectContext(
  userId: string,
  projectId: string,
  conversationId: string,
  query: string
) {
  const project = await getProject(userId, projectId)
  if (!project) return null

  const sources = await db
    .select({ name: projectSources.name, text: projectSources.extractedText })
    .from(projectSources)
    .where(
      and(
        eq(projectSources.projectId, projectId),
        eq(projectSources.userId, userId),
        eq(projectSources.status, "ready")
      )
    )

  const sourceContext = selectRelevantText(
    sources.map((source) => ({ label: source.name, text: source.text ?? "" })),
    query,
    8_000
  )

  if (project.memoryMode === "sources") {
    return { project, context: sourceContext }
  }

  const pastMessages = await db
    .select({
      role: messages.role,
      parts: messages.parts,
      title: conversations.title,
    })
    .from(messages)
    .innerJoin(conversations, eq(messages.conversationId, conversations.id))
    .where(
      and(
        eq(conversations.userId, userId),
        eq(conversations.projectId, projectId),
        ne(conversations.id, conversationId)
      )
    )
    .orderBy(desc(messages.createdAt))
    .limit(40)

  const pastContext = selectRelevantText(
    pastMessages.map((message) => ({
      label: `${message.title} (${message.role})`,
      text: message.parts
        .filter((part) => part.type === "text")
        .map((part) => part.text)
        .join("\n"),
    })),
    query,
    4_000
  )

  return {
    project,
    context: [sourceContext, pastContext].filter(Boolean).join("\n\n"),
  }
}

function selectRelevantText(
  documents: { label: string; text: string }[],
  query: string,
  maxCharacters: number
) {
  const terms = [...new Set(query.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [])]
  const ranked = documents
    .map((document) => {
      const text = document.text.slice(0, 100_000)
      const lower = text.toLowerCase()
      const score = terms.reduce(
        (total, term) => total + (lower.split(term).length - 1),
        0
      )
      return { ...document, text, score }
    })
    .filter((document) => document.text.trim())
    .sort((left, right) => right.score - left.score)
  const matching = ranked.some((document) => document.score > 0)
    ? ranked.filter((document) => document.score > 0)
    : ranked

  let remaining = maxCharacters
  const excerpts: string[] = []
  for (const document of matching) {
    if (remaining <= 0 || excerpts.length >= 5) break
    const text = document.text.slice(0, Math.min(2_000, remaining)).trim()
    if (!text) continue
    const excerpt = `[${document.label}]\n${text}`
    excerpts.push(excerpt)
    remaining -= excerpt.length
  }
  return excerpts.join("\n\n")
}

function toProjectRecord(project: {
  id: string
  name: string
  memoryMode: string
  customInstructions: string | null
  pluginIds: string[]
  updatedAt: Date
}): ProjectRecord {
  return {
    ...project,
    memoryMode: project.memoryMode === "project" ? "project" : "sources",
    updatedAt: project.updatedAt.toISOString(),
  }
}
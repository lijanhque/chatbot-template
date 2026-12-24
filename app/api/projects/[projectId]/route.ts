import { z } from "zod"

import { pluginIds } from "@/tools"
import { getProject, projectMemoryModes, updateProject } from "@/lib/projects"
import { getSession } from "@/lib/session"
import { getAccountPlan } from "@/lib/account"
import { PLAN_CONFIG } from "@/lib/plans"

const projectIdSchema = z.string().uuid()
const updateProjectSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    memoryMode: z.enum(projectMemoryModes).optional(),
    customInstructions: z.string().trim().max(4_000).nullable().optional(),
    pluginIds: z
      .array(z.enum(pluginIds))
      .max(pluginIds.length)
      .refine((ids) => new Set(ids).size === ids.length)
      .optional(),
  })
  .refine((value) => Object.keys(value).length > 0)

export async function GET(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const session = await getSession(request.headers)
  if (!session) {
    return Response.json({ error: "Authentication required." }, { status: 401 })
  }

  const { projectId } = await params
  if (!projectIdSchema.safeParse(projectId).success) {
    return Response.json({ error: "Invalid project ID." }, { status: 400 })
  }

  const project = await getProject(session.user.id, projectId)
  if (!project) {
    return Response.json({ error: "Project not found." }, { status: 404 })
  }

  return Response.json({ project })
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const session = await getSession(request.headers)
  if (!session) {
    return Response.json({ error: "Authentication required." }, { status: 401 })
  }

  const { projectId } = await params
  if (!projectIdSchema.safeParse(projectId).success) {
    return Response.json({ error: "Invalid project ID." }, { status: 400 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 })
  }

  const parsed = updateProjectSchema.safeParse(body)
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid project settings." },
      { status: 400 }
    )
  }

  if (parsed.data.pluginIds) {
    const currentProject = await getProject(session.user.id, projectId)
    if (!currentProject) {
      return Response.json({ error: "Project not found." }, { status: 404 })
    }

    const addsPlugins = parsed.data.pluginIds.some(
      (pluginId) => !currentProject.pluginIds.includes(pluginId)
    )
    const plan = await getAccountPlan(session.user.id)
    if (addsPlugins && !PLAN_CONFIG[plan].features.plugins) {
      return Response.json(
        { error: "Plugins require a Pro or Max subscription." },
        { status: 403 }
      )
    }
  }

  const project = await updateProject(session.user.id, projectId, parsed.data)
  if (!project) {
    return Response.json({ error: "Project not found." }, { status: 404 })
  }

  return Response.json({ project })
}

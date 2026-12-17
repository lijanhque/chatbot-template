import { z } from "zod"

import { createProject, listProjects, projectMemoryModes } from "@/lib/projects"
import { getSession } from "@/lib/session"

const createProjectSchema = z.object({
  name: z.string().trim().min(1).max(80),
  memoryMode: z.enum(projectMemoryModes).default("sources"),
})

export async function GET(request: Request) {
  const session = await getSession(request.headers)
  if (!session) {
    return Response.json({ error: "Authentication required." }, { status: 401 })
  }

  return Response.json({ projects: await listProjects(session.user.id) })
}

export async function POST(request: Request) {
  const session = await getSession(request.headers)
  if (!session) {
    return Response.json({ error: "Authentication required." }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 })
  }

  const parsed = createProjectSchema.safeParse(body)
  if (!parsed.success) {
    return Response.json({ error: "Invalid project details." }, { status: 400 })
  }

  const project = await createProject(
    session.user.id,
    parsed.data.name,
    parsed.data.memoryMode
  )
  return Response.json({ project }, { status: 201 })
}
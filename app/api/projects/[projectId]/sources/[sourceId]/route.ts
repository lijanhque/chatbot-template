import { del } from "@vercel/blob"
import { z } from "zod"

import { deleteProjectSource, getProject } from "@/lib/projects"
import { getSession } from "@/lib/session"

const idSchema = z.string().uuid()

export async function DELETE(
  request: Request,
  {
    params,
  }: { params: Promise<{ projectId: string; sourceId: string }> }
) {
  const session = await getSession(request.headers)
  if (!session) {
    return Response.json({ error: "Authentication required." }, { status: 401 })
  }

  const { projectId, sourceId } = await params
  if (!idSchema.safeParse(projectId).success || !idSchema.safeParse(sourceId).success) {
    return Response.json({ error: "Invalid source or project ID." }, { status: 400 })
  }

  const project = await getProject(session.user.id, projectId)
  if (!project) {
    return Response.json({ error: "Project not found." }, { status: 404 })
  }

  const source = await deleteProjectSource(session.user.id, projectId, sourceId)
  if (!source) {
    return Response.json({ error: "Source not found." }, { status: 404 })
  }

  await del(source.pathname).catch(() => undefined)
  return Response.json({ deleted: true })
}
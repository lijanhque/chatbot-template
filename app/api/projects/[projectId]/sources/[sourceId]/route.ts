import { del } from "@vercel/blob"
import { z } from "zod"

import {
  deleteProjectSource,
  getProject,
  getProjectSourcePathname,
} from "@/lib/projects"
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

  const pathname = await getProjectSourcePathname(
    session.user.id,
    projectId,
    sourceId
  )
  if (!pathname) {
    return Response.json({ error: "Source not found." }, { status: 404 })
  }

  try {
    await del(pathname)
  } catch {
    return Response.json({ error: "Unable to delete the source file from storage." }, { status: 502 })
  }

  await deleteProjectSource(session.user.id, projectId, sourceId)
  return Response.json({ deleted: true })
}
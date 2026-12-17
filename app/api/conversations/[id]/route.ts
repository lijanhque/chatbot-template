import { z } from "zod"

import { loadConversation } from "@/lib/chat-store"
import { getSession } from "@/lib/session"

const idSchema = z.string().uuid()

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession(request.headers)
  if (!session) {
    return Response.json({ error: "Authentication required." }, { status: 401 })
  }

  const { id } = await params
  if (!idSchema.safeParse(id).success) {
    return Response.json({ error: "Invalid conversation ID." }, { status: 400 })
  }

  const projectId = new URL(request.url).searchParams.get("projectId")
  if (projectId && !idSchema.safeParse(projectId).success) {
    return Response.json({ error: "Invalid project ID." }, { status: 400 })
  }

  const messages = await loadConversation(session.user.id, id, projectId)
  if (!messages) {
    return Response.json({ error: "Conversation not found." }, { status: 404 })
  }

  return Response.json({ messages })
}

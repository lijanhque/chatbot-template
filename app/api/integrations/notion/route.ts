import { z } from "zod"

import {
  disconnectNotion,
  getNotionConnectionStatus,
  getNotionOAuthConfig,
} from "@/lib/notion-mcp"
import { getSession } from "@/lib/session"

export async function GET(request: Request) {
  const session = await getSession(request.headers)
  if (!session) {
    return Response.json({ error: "Authentication required." }, { status: 401 })
  }

  const connection = await getNotionConnectionStatus(session.user.id)
  return Response.json({
    configured: Boolean(getNotionOAuthConfig(request.url)),
    connection,
  })
}

export async function DELETE(request: Request) {
  const session = await getSession(request.headers)
  if (!session) {
    return Response.json({ error: "Authentication required." }, { status: 401 })
  }

  const origin = request.headers.get("origin")
  let configuredOrigin: string | null = null
  try {
    configuredOrigin = new URL(process.env.BETTER_AUTH_URL ?? "").origin
  } catch {
    configuredOrigin = null
  }
  const requestOrigin = new URL(request.url).origin
  if (!origin || (origin !== requestOrigin && origin !== configuredOrigin)) {
    return Response.json({ error: "Invalid request origin." }, { status: 403 })
  }

  const body: unknown = await request.json().catch(() => null)
  const parsedBody = z.object({ disconnect: z.literal(true) }).safeParse(body)
  if (!parsedBody.success) {
    return Response.json(
      { error: "Invalid disconnect request." },
      { status: 400 }
    )
  }

  await disconnectNotion(session.user.id)
  return Response.json({ disconnected: true })
}

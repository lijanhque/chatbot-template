import { z } from "zod"

import {
  getGoogleConnection,
  getGoogleOAuthConfig,
  revokeGoogleConnection,
} from "@/lib/google-oauth"
import { getSession } from "@/lib/session"

export async function GET(request: Request) {
  const session = await getSession(request.headers)
  if (!session) {
    return Response.json({ error: "Authentication required." }, { status: 401 })
  }

  const connection = await getGoogleConnection(session.user.id)
  return Response.json({
    configured: Boolean(getGoogleOAuthConfig()),
    connection: connection
      ? {
          email: connection.email,
          connectedAt: connection.connectedAt,
        }
      : null,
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

  try {
    const result = await revokeGoogleConnection(session.user.id)
    if (!result.revoked) {
      console.error(
        "Google was disconnected locally, but remote revocation failed.",
        result.error
      )
    }
    return Response.json({ disconnected: true, revoked: result.revoked })
  } catch (error) {
    console.error("Unable to revoke Google connection.", error)
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to disconnect Google.",
      },
      { status: 502 }
    )
  }
}

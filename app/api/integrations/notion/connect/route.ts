import { NextResponse } from "next/server"

import {
  createNotionConnectState,
  getNotionOAuthConfig,
  notionStateCookieName,
  notionStateMaxAgeSeconds,
  startNotionAuthorization,
} from "@/lib/notion-mcp"
import { getSession } from "@/lib/session"

export const runtime = "nodejs"

export async function GET(request: Request) {
  const session = await getSession(request.headers)
  if (!session) {
    return NextResponse.redirect(new URL("/login", request.url))
  }

  const config = getNotionOAuthConfig(request.url)
  if (!config) {
    return NextResponse.redirect(
      new URL(
        "/?integration=notion&integrationError=not_configured",
        request.url
      )
    )
  }

  try {
    const state = createNotionConnectState(session.user.id, config.secret)
    const authorizationUrl = await startNotionAuthorization(
      session.user.id,
      request.url
    )
    const response = NextResponse.redirect(
      authorizationUrl ??
        new URL("/?integration=notion&integration=connected", config.appUrl)
    )
    if (authorizationUrl) {
      response.cookies.set(notionStateCookieName, state, {
        httpOnly: true,
        secure: config.appUrl.protocol === "https:",
        sameSite: "lax",
        path: "/api/integrations/notion",
        maxAge: notionStateMaxAgeSeconds,
      })
    }
    return response
  } catch (error) {
    console.error("Unable to start Notion MCP OAuth.", error)
    return NextResponse.redirect(
      new URL(
        "/?integration=notion&integrationError=connection_failed",
        config.appUrl
      )
    )
  }
}

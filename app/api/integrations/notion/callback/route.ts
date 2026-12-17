import { cookies } from "next/headers"
import { NextResponse } from "next/server"

import {
  finishNotionAuthorization,
  getNotionOAuthConfig,
  notionStateCookieName,
  verifyNotionConnectState,
} from "@/lib/notion-mcp"
import { getSession } from "@/lib/session"

export const runtime = "nodejs"

export async function GET(request: Request) {
  const url = new URL(request.url)
  const cookieStore = await cookies()
  const cookieState = cookieStore.get(notionStateCookieName)?.value
  const config = getNotionOAuthConfig(request.url)
  const session = await getSession(request.headers)

  if (!session) return callbackRedirect("not_signed_in", config?.appUrl)
  if (!config) return callbackRedirect("not_configured")
  if (
    !verifyNotionConnectState(
      url.searchParams.get("state"),
      cookieState,
      session.user.id,
      config.secret
    )
  ) {
    return callbackRedirect("invalid_state", config.appUrl)
  }
  if (url.searchParams.has("error")) {
    return callbackRedirect("authorization_cancelled", config.appUrl)
  }

  const code = url.searchParams.get("code")
  const state = url.searchParams.get("state")
  const issuer = url.searchParams.get("iss") ?? undefined
  if (!code || code.length > 4096 || !state || state.length > 2048) {
    return callbackRedirect("missing_code", config.appUrl)
  }
  if (issuer && issuer.length > 2048) {
    return callbackRedirect("connection_failed", config.appUrl)
  }

  try {
    const result = await finishNotionAuthorization(
      session.user.id,
      code,
      state,
      issuer,
      request.url
    )
    if (result !== "AUTHORIZED") {
      throw new Error("Notion authorization did not complete.")
    }
  } catch (error) {
    console.error("Unable to complete Notion MCP OAuth.", error)
    return callbackRedirect("connection_failed", config.appUrl)
  }

  return callbackRedirect("connected", config.appUrl)
}

function callbackRedirect(result: string, appUrl?: URL) {
  if (!appUrl) {
    const response = NextResponse.json(
      { error: "Notion MCP OAuth is not configured." },
      { status: 503 }
    )
    clearStateCookie(response)
    return response
  }

  const redirectUrl = new URL("/", appUrl)
  redirectUrl.searchParams.set("integration", "notion")
  if (result !== "connected") {
    redirectUrl.searchParams.set("integrationError", result)
  }
  const response = NextResponse.redirect(redirectUrl)
  clearStateCookie(response)
  return response
}

function clearStateCookie(response: NextResponse) {
  response.cookies.set(notionStateCookieName, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/integrations/notion",
    maxAge: 0,
  })
}

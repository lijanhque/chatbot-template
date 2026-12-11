import { NextResponse } from "next/server"

import {
  createGitHubInstallState,
  getGitHubAppConfig,
  getPublicAppBaseUrl,
  githubStateCookieName,
  githubStateMaxAgeSeconds,
} from "@/lib/github-app"
import { getSession } from "@/lib/session"

export const runtime = "nodejs"

export async function GET(request: Request) {
  const baseUrl = getPublicAppBaseUrl()
  if (!baseUrl) {
    return Response.json(
      { error: "Set a valid BETTER_AUTH_URL before connecting GitHub." },
      { status: 503 }
    )
  }

  const session = await getSession(request.headers)
  if (!session) {
    return Response.redirect(new URL("/login", baseUrl))
  }

  const config = getGitHubAppConfig()
  if (!config) {
    return Response.redirect(
      new URL("/?integration=github&integrationError=not_configured", baseUrl)
    )
  }

  const state = createGitHubInstallState(session.user.id, config.secret)
  const githubUrl = new URL(
    `https://github.com/apps/${encodeURIComponent(config.appSlug)}/installations/new`
  )
  githubUrl.searchParams.set("state", state)

  const response = NextResponse.redirect(githubUrl)
  response.cookies.set(githubStateCookieName, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/integrations/github",
    maxAge: githubStateMaxAgeSeconds,
  })

  return response
}

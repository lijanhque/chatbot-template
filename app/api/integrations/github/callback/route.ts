import { cookies } from "next/headers"
import { NextResponse } from "next/server"

import { db } from "@/db"
import { githubInstallations } from "@/db/schema"
import {
  createGitHubAppJwt,
  getGitHubAppConfig,
  getPublicAppBaseUrl,
  githubStateCookieName,
  verifyGitHubInstallState,
} from "@/lib/github-app"
import { getSession } from "@/lib/session"

export const runtime = "nodejs"

type GitHubInstallationResponse = {
  app_id: number | string
  account: {
    login: string
    type: string
  }
  repository_selection: string
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const state = url.searchParams.get("state")
  const installationId = url.searchParams.get("installation_id")
  const setupAction = url.searchParams.get("setup_action")
  const cookieStore = await cookies()
  const cookieState = cookieStore.get(githubStateCookieName)?.value
  const config = getGitHubAppConfig()
  const session = await getSession(request.headers)

  if (!session) {
    return callbackRedirect("not_signed_in")
  }
  if (!config) {
    return callbackRedirect("not_configured")
  }

  if (
    !verifyGitHubInstallState(
      state,
      cookieState,
      session.user.id,
      config.secret
    )
  ) {
    return callbackRedirect("invalid_state")
  }

  if (setupAction !== "install" && setupAction !== "update") {
    return callbackRedirect(
      setupAction === "request" ? "approval_required" : "installation_cancelled"
    )
  }

  if (!installationId || !/^\d{1,20}$/.test(installationId)) {
    return callbackRedirect("invalid_installation")
  }

  const jwt = createGitHubAppJwt(config)
  let githubResponse: Response
  try {
    githubResponse = await fetch(
      `https://api.github.com/app/installations/${encodeURIComponent(installationId)}`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${jwt}`,
          "X-GitHub-Api-Version": "2022-11-28",
        },
        cache: "no-store",
      }
    )
  } catch (error) {
    console.error("Unable to verify the GitHub App installation.", error)
    return callbackRedirect("verification_failed")
  }

  if (!githubResponse.ok) {
    return callbackRedirect("verification_failed")
  }

  const installation: unknown = await githubResponse.json().catch(() => null)
  if (!isGitHubInstallation(installation, config.appId)) {
    return callbackRedirect("verification_failed")
  }

  await db
    .insert(githubInstallations)
    .values({
      userId: session.user.id,
      installationId,
      accountLogin: installation.account.login,
      accountType: installation.account.type,
      repositorySelection: installation.repository_selection,
    })
    .onConflictDoUpdate({
      target: [githubInstallations.userId, githubInstallations.installationId],
      set: {
        accountLogin: installation.account.login,
        accountType: installation.account.type,
        repositorySelection: installation.repository_selection,
        updatedAt: new Date(),
      },
    })

  return callbackRedirect("connected")
}

function isGitHubInstallation(
  value: unknown,
  appId: string
): value is GitHubInstallationResponse {
  if (!value || typeof value !== "object") return false
  if (!("app_id" in value) || String(value.app_id) !== appId) return false
  if (
    !("account" in value) ||
    !value.account ||
    typeof value.account !== "object"
  ) {
    return false
  }

  return (
    "login" in value.account &&
    typeof value.account.login === "string" &&
    "type" in value.account &&
    (value.account.type === "User" || value.account.type === "Organization") &&
    "repository_selection" in value &&
    (value.repository_selection === "all" ||
      value.repository_selection === "selected")
  )
}

function callbackRedirect(result: string) {
  const baseUrl = getPublicAppBaseUrl()
  if (!baseUrl) {
    const response = NextResponse.json(
      { error: "GitHub App is not configured." },
      { status: 503 }
    )
    clearStateCookie(response)
    return response
  }

  const redirectUrl = new URL("/", baseUrl)
  redirectUrl.searchParams.set("integration", "github")
  if (result !== "connected") {
    redirectUrl.searchParams.set("integrationError", result)
  }

  const response = NextResponse.redirect(redirectUrl)
  clearStateCookie(response)
  return response
}

function clearStateCookie(response: NextResponse) {
  response.cookies.set(githubStateCookieName, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/integrations/github",
    maxAge: 0,
  })
}

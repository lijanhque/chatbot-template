import { cookies } from "next/headers"
import { NextResponse } from "next/server"

import { db } from "@/db"
import { googleConnections } from "@/db/schema"
import {
  decryptGoogleRefreshToken,
  encryptGoogleRefreshToken,
  exchangeGoogleAuthorizationCode,
  getGoogleConnection,
  getGoogleOAuthConfig,
  getGoogleProfile,
  googleStateCookieName,
  verifyGoogleConnectState,
} from "@/lib/google-oauth"
import { getSession } from "@/lib/session"

export const runtime = "nodejs"

export async function GET(request: Request) {
  const url = new URL(request.url)
  const cookieStore = await cookies()
  const cookieState = cookieStore.get(googleStateCookieName)?.value
  const config = getGoogleOAuthConfig()
  const session = await getSession(request.headers)

  if (!session) return callbackRedirect("not_signed_in")
  if (!config) return callbackRedirect("not_configured")
  if (
    !verifyGoogleConnectState(
      url.searchParams.get("state"),
      cookieState,
      session.user.id,
      config.secret
    )
  ) {
    return callbackRedirect("invalid_state")
  }
  if (url.searchParams.has("error")) {
    return callbackRedirect("authorization_cancelled")
  }

  const code = url.searchParams.get("code")
  if (!code || code.length > 4096) {
    return callbackRedirect("missing_code")
  }

  try {
    const tokens = await exchangeGoogleAuthorizationCode(config, code)
    const profile = await getGoogleProfile(tokens.accessToken)
    const previousConnection = await getGoogleConnection(session.user.id)
    const refreshToken =
      tokens.refreshToken ??
      (previousConnection
        ? decryptGoogleRefreshToken(
            previousConnection.encryptedRefreshToken,
            config.secret
          )
        : null)

    if (!refreshToken) {
      return callbackRedirect("missing_refresh_token")
    }

    await db
      .insert(googleConnections)
      .values({
        userId: session.user.id,
        email: profile.email,
        encryptedRefreshToken: encryptGoogleRefreshToken(
          refreshToken,
          config.secret
        ),
      })
      .onConflictDoUpdate({
        target: googleConnections.userId,
        set: {
          email: profile.email,
          encryptedRefreshToken: encryptGoogleRefreshToken(
            refreshToken,
            config.secret
          ),
          updatedAt: new Date(),
        },
      })
  } catch (error) {
    console.error("Unable to complete Google OAuth connection.", error)
    return callbackRedirect("connection_failed")
  }

  return callbackRedirect("connected")
}

function callbackRedirect(result: string) {
  const appUrl = process.env.BETTER_AUTH_URL
  let baseUrl: URL
  try {
    if (!appUrl) throw new Error("Missing application URL.")
    baseUrl = new URL(appUrl)
    if (
      baseUrl.protocol !== "https:" &&
      !(
        baseUrl.protocol === "http:" &&
        (baseUrl.hostname === "localhost" || baseUrl.hostname === "127.0.0.1")
      )
    ) {
      throw new Error("Invalid application URL.")
    }
  } catch {
    const response = NextResponse.json(
      { error: "Google OAuth is not configured." },
      { status: 503 }
    )
    clearStateCookie(response)
    return response
  }

  const redirectUrl = new URL("/", baseUrl)
  redirectUrl.searchParams.set("integration", "google")
  if (result !== "connected") {
    redirectUrl.searchParams.set("integrationError", result)
  }
  const response = NextResponse.redirect(redirectUrl)
  clearStateCookie(response)
  return response
}

function clearStateCookie(response: NextResponse) {
  response.cookies.set(googleStateCookieName, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/integrations/google",
    maxAge: 0,
  })
}

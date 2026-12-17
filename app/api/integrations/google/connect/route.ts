import { NextResponse } from "next/server"

import {
  createGoogleConnectState,
  getGoogleAuthorizationUrl,
  getGoogleOAuthConfig,
  googleStateCookieName,
  googleStateMaxAgeSeconds,
} from "@/lib/google-oauth"
import { getSession } from "@/lib/session"

export const runtime = "nodejs"

export async function GET(request: Request) {
  const session = await getSession(request.headers)
  if (!session) {
    return NextResponse.redirect(new URL("/login", request.url))
  }

  const config = getGoogleOAuthConfig()
  if (!config) {
    return NextResponse.redirect(
      new URL(
        "/?integration=google&integrationError=not_configured",
        request.url
      )
    )
  }

  const state = createGoogleConnectState(session.user.id, config.secret)
  const response = NextResponse.redirect(
    getGoogleAuthorizationUrl(config, state)
  )
  response.cookies.set(googleStateCookieName, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/integrations/google",
    maxAge: googleStateMaxAgeSeconds,
  })
  return response
}

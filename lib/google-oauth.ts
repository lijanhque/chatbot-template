import "server-only"

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto"
import { and, eq } from "drizzle-orm"

import { db } from "@/db"
import { googleConnections } from "@/db/schema"

export const googleStateCookieName = "google_connect_state"
export const googleStateMaxAgeSeconds = 600

const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/documents",
  "https://www.googleapis.com/auth/spreadsheets",
]

type GoogleOAuthConfig = {
  clientId: string
  clientSecret: string
  redirectUri: string
  secret: string
}

export function getGoogleOAuthConfig(): GoogleOAuthConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()
  const secret = process.env.BETTER_AUTH_SECRET
  const appUrl = process.env.BETTER_AUTH_URL

  if (!clientId || !clientSecret || !secret || !appUrl) return null

  try {
    const url = new URL(appUrl)
    if (
      url.protocol !== "https:" &&
      !(
        url.protocol === "http:" &&
        (url.hostname === "localhost" || url.hostname === "127.0.0.1")
      )
    ) {
      return null
    }

    return {
      clientId,
      clientSecret,
      redirectUri: new URL("/api/integrations/google/callback", url).toString(),
      secret,
    }
  } catch {
    return null
  }
}

export function createGoogleConnectState(userId: string, secret: string) {
  const payload = Buffer.from(
    JSON.stringify({
      userId,
      expiresAt: Math.floor(Date.now() / 1000) + googleStateMaxAgeSeconds,
      nonce: randomBytes(32).toString("base64url"),
    })
  ).toString("base64url")
  const signature = createHmac("sha256", secret)
    .update(payload)
    .digest("base64url")
  return `${payload}.${signature}`
}

export function verifyGoogleConnectState(
  state: string | null,
  cookieState: string | undefined,
  userId: string,
  secret: string
) {
  if (
    !state ||
    !cookieState ||
    state.length > 2048 ||
    cookieState.length > 2048 ||
    !safeEqual(state, cookieState)
  ) {
    return false
  }

  const [payload, signature, extra] = state.split(".")
  if (!payload || !signature || extra) return false

  const expectedSignature = createHmac("sha256", secret)
    .update(payload)
    .digest("base64url")
  if (!safeEqual(signature, expectedSignature)) return false

  try {
    const data: unknown = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    )
    if (!data || typeof data !== "object") return false
    const stateData = data as {
      userId?: unknown
      expiresAt?: unknown
      nonce?: unknown
    }
    const now = Math.floor(Date.now() / 1000)
    return (
      stateData.userId === userId &&
      typeof stateData.expiresAt === "number" &&
      stateData.expiresAt > now &&
      stateData.expiresAt <= now + googleStateMaxAgeSeconds &&
      typeof stateData.nonce === "string" &&
      stateData.nonce.length >= 32
    )
  } catch {
    return false
  }
}

export function encryptGoogleRefreshToken(token: string, secret: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv(
    "aes-256-gcm",
    createHash("sha256").update(secret).digest(),
    iv
  )
  const ciphertext = Buffer.concat([
    cipher.update(token, "utf8"),
    cipher.final(),
  ])
  return [
    "v1",
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".")
}

export function decryptGoogleRefreshToken(
  encryptedToken: string,
  secret: string
) {
  const [version, encodedIv, encodedTag, encodedCiphertext, extra] =
    encryptedToken.split(".")
  if (
    version !== "v1" ||
    !encodedIv ||
    !encodedTag ||
    !encodedCiphertext ||
    extra
  ) {
    throw new Error("Stored Google connection data is invalid.")
  }

  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      createHash("sha256").update(secret).digest(),
      Buffer.from(encodedIv, "base64url")
    )
    decipher.setAuthTag(Buffer.from(encodedTag, "base64url"))
    return Buffer.concat([
      decipher.update(Buffer.from(encodedCiphertext, "base64url")),
      decipher.final(),
    ]).toString("utf8")
  } catch {
    throw new Error(
      "Unable to decrypt the stored Google connection. Check BETTER_AUTH_SECRET."
    )
  }
}

export async function exchangeGoogleAuthorizationCode(
  config: GoogleOAuthConfig,
  code: string
) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
    }),
    cache: "no-store",
  })
  const result: unknown = await response.json().catch(() => null)
  if (!response.ok || !isRecord(result)) {
    throw new Error("Google could not complete the authorization.")
  }

  if (
    typeof result.access_token !== "string" ||
    typeof result.token_type !== "string" ||
    (result.refresh_token !== undefined &&
      typeof result.refresh_token !== "string")
  ) {
    throw new Error("Google returned an invalid authorization response.")
  }

  return {
    accessToken: result.access_token,
    refreshToken:
      typeof result.refresh_token === "string" ? result.refresh_token : null,
  }
}

export async function getGoogleProfile(accessToken: string) {
  const response = await fetch(
    "https://openidconnect.googleapis.com/v1/userinfo",
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    }
  )
  const result: unknown = await response.json().catch(() => null)
  if (
    !response.ok ||
    !isRecord(result) ||
    typeof result.email !== "string" ||
    result.email_verified !== true
  ) {
    throw new Error("Google did not return a verified account email.")
  }
  return { email: result.email }
}

export async function getGoogleConnection(userId: string) {
  const [connection] = await db
    .select({
      email: googleConnections.email,
      encryptedRefreshToken: googleConnections.encryptedRefreshToken,
      connectedAt: googleConnections.connectedAt,
    })
    .from(googleConnections)
    .where(eq(googleConnections.userId, userId))
    .limit(1)
  return connection ?? null
}

export async function getGoogleAccessToken(userId: string) {
  const config = getGoogleOAuthConfig()
  if (!config) throw new Error("Google OAuth is not configured.")

  const connection = await getGoogleConnection(userId)
  if (!connection) {
    throw new Error("Connect Google Docs or Google Sheets in Plugins first.")
  }

  const refreshToken = decryptGoogleRefreshToken(
    connection.encryptedRefreshToken,
    config.secret
  )
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  })
  const result: unknown = await response.json().catch(() => null)
  if (
    !response.ok ||
    !isRecord(result) ||
    typeof result.access_token !== "string"
  ) {
    if (isRecord(result) && result.error === "invalid_grant") {
      await db
        .delete(googleConnections)
        .where(
          and(
            eq(googleConnections.userId, userId),
            eq(
              googleConnections.encryptedRefreshToken,
              connection.encryptedRefreshToken
            )
          )
        )
    }
    throw new Error(
      "Google access could not be refreshed. Reconnect your Google account in Plugins."
    )
  }
  return result.access_token
}

export async function requestGoogleApi(
  userId: string,
  url: string,
  init: RequestInit = {}
) {
  const accessToken = await getGoogleAccessToken(userId)
  const headers = new Headers(init.headers)
  headers.set("Authorization", `Bearer ${accessToken}`)
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }

  const response = await fetch(url, {
    ...init,
    headers,
    cache: "no-store",
  })
  const result: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(
      `Google API request failed (${response.status}): ${getGoogleErrorMessage(result)}`
    )
  }
  return result
}

export async function revokeGoogleConnection(userId: string) {
  const connection = await getGoogleConnection(userId)
  if (!connection) return { revoked: true as const }

  let revocationFailed = false
  let revocationError: unknown
  try {
    const config = getGoogleOAuthConfig()
    if (!config) throw new Error("Google OAuth is not configured.")

    const refreshToken = decryptGoogleRefreshToken(
      connection.encryptedRefreshToken,
      config.secret
    )
    const response = await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: refreshToken }),
      cache: "no-store",
    })
    if (!response.ok && response.status !== 400) {
      throw new Error("Google could not revoke the connection.")
    }
  } catch (error) {
    revocationFailed = true
    revocationError = error
  }

  await db
    .delete(googleConnections)
    .where(
      and(
        eq(googleConnections.userId, userId),
        eq(
          googleConnections.encryptedRefreshToken,
          connection.encryptedRefreshToken
        )
      )
    )

  return revocationFailed
    ? { revoked: false as const, error: revocationError }
    : { revoked: true as const }
}

export function getGoogleAuthorizationUrl(
  config: GoogleOAuthConfig,
  state: string
) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth")
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  }).toString()
  return url
}

function getGoogleErrorMessage(value: unknown) {
  if (
    isRecord(value) &&
    isRecord(value.error) &&
    typeof value.error.message === "string"
  ) {
    return value.error.message.slice(0, 300)
  }
  return "Google did not provide an error description."
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function safeEqual(first: string, second: string) {
  const firstBuffer = Buffer.from(first)
  const secondBuffer = Buffer.from(second)
  return (
    firstBuffer.length === secondBuffer.length &&
    timingSafeEqual(firstBuffer, secondBuffer)
  )
}

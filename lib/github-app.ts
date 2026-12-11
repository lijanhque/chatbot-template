import "server-only"

import {
  createPrivateKey,
  createHmac,
  createSign,
  randomBytes,
  timingSafeEqual,
} from "node:crypto"
import { and, eq } from "drizzle-orm"

import { db } from "@/db"
import { githubInstallations } from "@/db/schema"

export const githubStateCookieName = "github_install_state"
export const githubStateMaxAgeSeconds = 600

type GitHubAppConfig = {
  appId: string
  appSlug: string
  privateKey: string
  secret: string
}

export type GitHubInstallationPermissions = Partial<
  Record<"contents" | "issues" | "pull_requests", "read" | "write">
>

export function getPublicAppBaseUrl() {
  const configuredUrl = process.env.BETTER_AUTH_URL
  if (!configuredUrl) return null

  try {
    const url = new URL(configuredUrl)
    if (
      url.protocol !== "https:" &&
      !(
        url.protocol === "http:" &&
        (url.hostname === "localhost" || url.hostname === "127.0.0.1")
      )
    ) {
      return null
    }
    return url
  } catch {
    return null
  }
}

export function getGitHubAppConfig(): GitHubAppConfig | null {
  const appId = process.env.GITHUB_APP_ID?.trim()
  const appSlug = process.env.GITHUB_APP_SLUG?.trim()
  const privateKey = process.env.GITHUB_APP_PRIVATE_KEY?.replace(/\\n/g, "\n")
  const secret = process.env.BETTER_AUTH_SECRET
  const baseUrl = getPublicAppBaseUrl()

  if (
    !appId ||
    !/^\d+$/.test(appId) ||
    !appSlug ||
    !/^[a-zA-Z0-9-]+$/.test(appSlug) ||
    !privateKey?.includes("PRIVATE KEY") ||
    !secret ||
    !baseUrl
  ) {
    return null
  }

  try {
    if (createPrivateKey(privateKey).asymmetricKeyType !== "rsa") return null
  } catch {
    return null
  }

  return { appId, appSlug, privateKey, secret }
}

export function createGitHubAppJwt(config: GitHubAppConfig) {
  const now = Math.floor(Date.now() / 1000)
  const header = Buffer.from(
    JSON.stringify({ alg: "RS256", typ: "JWT" })
  ).toString("base64url")
  const payload = Buffer.from(
    JSON.stringify({
      iat: now - 60,
      exp: now + 540,
      iss: config.appId,
    })
  ).toString("base64url")
  const unsignedToken = `${header}.${payload}`
  const signer = createSign("RSA-SHA256")
  signer.update(unsignedToken)
  signer.end()

  return `${unsignedToken}.${signer.sign(config.privateKey).toString("base64url")}`
}

export function createGitHubInstallState(userId: string, secret: string) {
  const payload = Buffer.from(
    JSON.stringify({
      userId,
      expiresAt: Math.floor(Date.now() / 1000) + githubStateMaxAgeSeconds,
      nonce: randomBytes(32).toString("base64url"),
    })
  ).toString("base64url")
  const signature = createHmac("sha256", secret)
    .update(payload)
    .digest("base64url")

  return `${payload}.${signature}`
}

export function verifyGitHubInstallState(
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
    const decoded: unknown = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    )
    if (!decoded || typeof decoded !== "object") return false

    const stateData = decoded as {
      userId?: unknown
      expiresAt?: unknown
      nonce?: unknown
    }
    const now = Math.floor(Date.now() / 1000)

    return (
      stateData.userId === userId &&
      typeof stateData.expiresAt === "number" &&
      stateData.expiresAt > now &&
      stateData.expiresAt <= now + githubStateMaxAgeSeconds &&
      typeof stateData.nonce === "string" &&
      stateData.nonce.length >= 32
    )
  } catch {
    return false
  }
}

export async function createGitHubInstallationToken(
  userId: string,
  installationId: string,
  permissions: GitHubInstallationPermissions,
  signal?: AbortSignal
) {
  if (!/^\d{1,20}$/.test(installationId)) {
    throw new Error("Invalid GitHub installation ID.")
  }
  if (Object.keys(permissions).length === 0) {
    throw new Error("Request at least one GitHub App permission.")
  }

  const config = getGitHubAppConfig()
  if (!config) throw new Error("GitHub App is not configured.")

  const [installation] = await db
    .select({ id: githubInstallations.id })
    .from(githubInstallations)
    .where(
      and(
        eq(githubInstallations.userId, userId),
        eq(githubInstallations.installationId, installationId)
      )
    )
    .limit(1)

  if (!installation) return null

  const response = await fetch(
    `https://api.github.com/app/installations/${encodeURIComponent(installationId)}/access_tokens`,
    {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${createGitHubAppJwt(config)}`,
        "Content-Type": "application/json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify({ permissions }),
      cache: "no-store",
      signal,
    }
  )

  if (!response.ok) {
    const errorResponse: unknown = await response.json().catch(() => null)
    const details = getGitHubErrorDetails(errorResponse)
    const recovery =
      response.status === 422
        ? " Check that the GitHub App has the requested repository permissions and that this installation approved any permission changes. Reconnect or reinstall the app after updating its permissions. This validation error is not retried automatically."
        : ""
    throw new Error(
      `GitHub installation token request failed (${response.status}): ${details}.${recovery}`
    )
  }

  const result: unknown = await response.json()
  if (
    !result ||
    typeof result !== "object" ||
    !("token" in result) ||
    typeof result.token !== "string" ||
    !("expires_at" in result) ||
    typeof result.expires_at !== "string"
  ) {
    throw new Error("GitHub returned an invalid installation token response.")
  }

  const expiresAt = new Date(result.expires_at)
  if (Number.isNaN(expiresAt.getTime())) {
    throw new Error("GitHub returned an invalid installation token expiry.")
  }

  return { token: result.token, expiresAt }
}

function getGitHubErrorDetails(value: unknown) {
  if (!value || typeof value !== "object") {
    return "GitHub did not provide an error description"
  }

  const record = value as Record<string, unknown>
  const details: string[] = []
  if (typeof record.message === "string" && record.message.trim()) {
    details.push(record.message.trim())
  }

  if (Array.isArray(record.errors)) {
    for (const error of record.errors) {
      if (typeof error === "string" && error.trim()) {
        details.push(error.trim())
        continue
      }
      if (!error || typeof error !== "object") continue

      const fields = error as Record<string, unknown>
      const description = ["resource", "field", "code", "message"]
        .flatMap((key) =>
          typeof fields[key] === "string" && fields[key]
            ? [`${key}: ${fields[key]}`]
            : []
        )
        .join(", ")
      if (description) details.push(description)
    }
  }

  const boundedDetails = [...new Set(details)]
    .map((detail) => detail.replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 300))
    .slice(0, 5)
    .join("; ")

  return boundedDetails || "GitHub did not provide an error description"
}

function safeEqual(first: string, second: string) {
  const firstBuffer = Buffer.from(first)
  const secondBuffer = Buffer.from(second)
  return (
    firstBuffer.length === secondBuffer.length &&
    timingSafeEqual(firstBuffer, secondBuffer)
  )
}

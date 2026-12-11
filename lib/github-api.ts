import "server-only"

import { and, eq, sql } from "drizzle-orm"

import { db } from "@/db"
import { githubInstallations } from "@/db/schema"
import {
  createGitHubInstallationToken,
  type GitHubInstallationPermissions,
} from "@/lib/github-app"

const githubApiBaseUrl = "https://api.github.com"

export async function requestGitHubRepositoryApi(
  userId: string,
  owner: string,
  repository: string,
  permissions: GitHubInstallationPermissions,
  path: string,
  options: {
    method?: "GET" | "POST"
    body?: unknown
    signal?: AbortSignal
  } = {}
): Promise<unknown> {
  const [installation] = await db
    .select({ installationId: githubInstallations.installationId })
    .from(githubInstallations)
    .where(
      and(
        eq(githubInstallations.userId, userId),
        sql`lower(${githubInstallations.accountLogin}) = lower(${owner})`
      )
    )
    .limit(1)

  if (!installation) {
    throw new Error(
      `No connected GitHub installation is available for ${owner}. Connect the GitHub account that owns this repository.`
    )
  }

  const timeout = AbortSignal.timeout(10_000)
  const signal = options.signal
    ? AbortSignal.any([options.signal, timeout])
    : timeout
  const installationToken = await createGitHubInstallationToken(
    userId,
    installation.installationId,
    permissions,
    signal
  )

  if (!installationToken) {
    throw new Error(
      `The GitHub installation for ${owner} is no longer connected. Reconnect it and try again.`
    )
  }

  const response = await fetch(
    `${githubApiBaseUrl}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repository)}${path}`,
    {
      method: options.method ?? "GET",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${installationToken.token}`,
        "Content-Type": "application/json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      ...(options.body === undefined
        ? {}
        : { body: JSON.stringify(options.body) }),
      cache: "no-store",
      signal,
    }
  )

  const result: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const message =
      isRecord(result) && typeof result.message === "string"
        ? result.message
        : "GitHub did not provide an error description."
    throw new Error(`GitHub API request failed (${response.status}): ${message}`)
  }

  return result
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

export function asString(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback
}

export function asNumber(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback
}

export function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "The GitHub request failed."
}

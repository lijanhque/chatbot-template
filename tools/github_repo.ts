import { tool } from "ai"
import { z } from "zod"

export const githubRepo = tool({
  description:
    "Get public stats for a GitHub repository: stars, forks, open issues, language, and description.",
  inputSchema: z.object({
    repo: z
      .string()
      .regex(/^[\w.-]+\/[\w.-]+$/, 'Must be in "owner/name" format.')
      .describe('The repository in "owner/name" format, e.g. "vercel/next.js"'),
  }),
  outputSchema: z.union([
    z.object({ error: z.string() }),
    z.object({
      repo: z.string(),
      description: z.string(),
      stars: z.number(),
      forks: z.number(),
      openIssues: z.number(),
      language: z.string(),
      url: z.string(),
    }),
  ]),
  execute: async ({ repo }, { abortSignal }) => {
    const timeout = AbortSignal.timeout(5000)
    const signal = abortSignal
      ? AbortSignal.any([abortSignal, timeout])
      : timeout

    try {
      const res = await fetch(`https://api.github.com/repos/${repo}`, {
        headers: { accept: "application/vnd.github+json" },
        signal,
      })

      const data: unknown = await res.json().catch(() => null)
      if (!res.ok) {
        const message =
          typeof data === "object" &&
          data !== null &&
          "message" in data &&
          typeof data.message === "string"
            ? data.message
            : `GitHub returned HTTP ${res.status}.`
        if (res.status === 404) {
          return {
            error: `GitHub could not find public repository ${repo}. Check the owner/name spelling and visibility. ${message}`,
          }
        }
        if (
          res.status === 403 &&
          res.headers.get("x-ratelimit-remaining") === "0"
        ) {
          return {
            error: `GitHub's public API rate limit was reached while looking up ${repo}. Try again later.`,
          }
        }
        return {
          error: `GitHub repository lookup failed for ${repo}: ${message}`,
        }
      }

      if (typeof data !== "object" || data === null) {
        return { error: `GitHub returned invalid repository data for ${repo}.` }
      }

      return {
        repo: String("full_name" in data ? (data.full_name ?? repo) : repo),
        description: String(
          "description" in data ? (data.description ?? "") : ""
        ),
        stars: Number(
          "stargazers_count" in data ? (data.stargazers_count ?? 0) : 0
        ),
        forks: Number("forks_count" in data ? (data.forks_count ?? 0) : 0),
        openIssues: Number(
          "open_issues_count" in data ? (data.open_issues_count ?? 0) : 0
        ),
        language: String(
          "language" in data ? (data.language ?? "Unknown") : "Unknown"
        ),
        url: String(
          "html_url" in data
            ? (data.html_url ?? `https://github.com/${repo}`)
            : `https://github.com/${repo}`
        ),
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.name === "TimeoutError"
            ? "The request timed out."
            : error.message
          : "Unknown network error."
      return {
        error: `Could not complete the GitHub lookup for ${repo}: ${message}`,
      }
    }
  },
})

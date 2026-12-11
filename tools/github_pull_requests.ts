import { tool } from "ai"
import { z } from "zod"

import {
  asNumber,
  asString,
  getErrorMessage,
  isRecord,
  requestGitHubRepositoryApi,
} from "@/lib/github-api"

const repositoryFields = {
  owner: z
    .string()
    .regex(/^[A-Za-z0-9-]{1,39}$/)
    .describe("GitHub account login that owns the repository."),
  repository: z
    .string()
    .regex(/^[A-Za-z0-9._-]{1,100}$/)
    .describe("Repository name without the owner prefix."),
}

const inputSchema = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("list").describe("List repository pull requests."),
    ...repositoryFields,
    state: z.enum(["open", "closed", "all"]).default("open"),
  }),
  z.object({
    operation: z
      .literal("review")
      .describe("Read a pull request and summarize its changed files."),
    ...repositoryFields,
    number: z.number().int().min(1).describe("Pull request number to read."),
  }),
])

export function createGitHubPullRequestsTool(userId: string) {
  return tool({
    description:
      "Use this tool for pull request work in a connected GitHub repository: list pull requests or read a pull request with its changed-file summary. Provide the repository owner and repository name separately. This tool cannot submit reviews or change pull requests.",
    inputSchema,
    outputSchema: z.union([
      z.object({ error: z.string() }),
      z.object({
        pullRequests: z.array(
          z.object({
            number: z.number(),
            title: z.string(),
            state: z.string(),
            author: z.string(),
            url: z.string(),
            updatedAt: z.string(),
          })
        ),
      }),
      z.object({
        pullRequest: z.object({
          number: z.number(),
          title: z.string(),
          state: z.string(),
          author: z.string(),
          body: z.string(),
          url: z.string(),
          base: z.string(),
          head: z.string(),
          files: z.array(
            z.object({
              filename: z.string(),
              status: z.string(),
              additions: z.number(),
              deletions: z.number(),
              patch: z.string(),
            })
          ),
        }),
      }),
    ]),
    execute: async (input, { abortSignal }) => {
      try {
        if (input.operation === "list") {
          const result = await requestGitHubRepositoryApi(
            userId,
            input.owner,
            input.repository,
            { pull_requests: "read" },
            `/pulls?state=${input.state}&per_page=20`,
            { signal: abortSignal }
          )
          if (!Array.isArray(result)) {
            throw new Error(
              "GitHub returned an invalid pull requests response."
            )
          }

          return {
            pullRequests: result.filter(isRecord).map((pullRequest) => ({
              number: asNumber(pullRequest.number),
              title: asString(pullRequest.title, "Untitled pull request"),
              state: asString(pullRequest.state),
              author: isRecord(pullRequest.user)
                ? asString(pullRequest.user.login)
                : "Unknown",
              url: asString(pullRequest.html_url),
              updatedAt: asString(pullRequest.updated_at),
            })),
          }
        }

        const [pullRequestResult, filesResult] = await Promise.all([
          requestGitHubRepositoryApi(
            userId,
            input.owner,
            input.repository,
            { pull_requests: "read" },
            `/pulls/${input.number}`,
            { signal: abortSignal }
          ),
          requestGitHubRepositoryApi(
            userId,
            input.owner,
            input.repository,
            { pull_requests: "read" },
            `/pulls/${input.number}/files?per_page=30`,
            { signal: abortSignal }
          ),
        ])
        if (!isRecord(pullRequestResult) || !Array.isArray(filesResult)) {
          throw new Error("GitHub returned an invalid pull request response.")
        }

        return {
          pullRequest: {
            number: asNumber(pullRequestResult.number),
            title: asString(pullRequestResult.title, "Untitled pull request"),
            state: asString(pullRequestResult.state),
            author: isRecord(pullRequestResult.user)
              ? asString(pullRequestResult.user.login)
              : "Unknown",
            body: asString(pullRequestResult.body).slice(0, 5000),
            url: asString(pullRequestResult.html_url),
            base: isRecord(pullRequestResult.base)
              ? asString(pullRequestResult.base.ref)
              : "",
            head: isRecord(pullRequestResult.head)
              ? asString(pullRequestResult.head.ref)
              : "",
            files: filesResult.filter(isRecord).map((file) => ({
              filename: asString(file.filename),
              status: asString(file.status),
              additions: asNumber(file.additions),
              deletions: asNumber(file.deletions),
              patch: asString(file.patch).slice(0, 8000),
            })),
          },
        }
      } catch (error) {
        return { error: getErrorMessage(error) }
      }
    },
  })
}

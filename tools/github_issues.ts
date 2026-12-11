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
    operation: z.literal("search").describe("Search repository issues."),
    ...repositoryFields,
    query: z
      .string()
      .max(200)
      .optional()
      .describe("Optional text to match against issue titles and bodies."),
    state: z.enum(["open", "closed", "all"]).default("open"),
  }),
  z.object({
    operation: z
      .literal("add_labels")
      .describe("Add labels to an issue after explicit user approval."),
    ...repositoryFields,
    issueNumber: z.number().int().min(1).describe("Issue number to update."),
    labels: z.array(z.string().trim().min(1).max(50)).min(1).max(10),
  }),
])

export function createGitHubIssuesTool(userId: string) {
  return tool({
    description:
      "Use this tool for issue work in a connected GitHub repository: search open, closed, or all issues by optional text, or add labels to an issue. Provide the repository owner and repository name separately. Adding labels always requires explicit user approval.",
    inputSchema,
    outputSchema: z.union([
      z.object({ error: z.string() }),
      z.object({
        issues: z.array(
          z.object({
            number: z.number(),
            title: z.string(),
            state: z.string(),
            labels: z.array(z.string()),
            body: z.string(),
            url: z.string(),
          })
        ),
      }),
      z.object({
        updated: z.literal(true),
        issueNumber: z.number(),
        labels: z.array(z.string()),
        url: z.string(),
      }),
    ]),
    execute: async (input, { abortSignal }) => {
      try {
        if (input.operation === "add_labels") {
          const result = await requestGitHubRepositoryApi(
            userId,
            input.owner,
            input.repository,
            { issues: "write" },
            `/issues/${input.issueNumber}/labels`,
            {
              method: "POST",
              body: { labels: input.labels },
              signal: abortSignal,
            }
          )
          if (!Array.isArray(result)) {
            throw new Error("GitHub returned an invalid issue-label response.")
          }

          const labels = result
            .filter(isRecord)
            .map((label) => asString(label.name))
            .filter(Boolean)

          return {
            updated: true as const,
            issueNumber: input.issueNumber,
            labels,
            url: `https://github.com/${input.owner}/${input.repository}/issues/${input.issueNumber}`,
          }
        }

        const result = await requestGitHubRepositoryApi(
          userId,
          input.owner,
          input.repository,
          { issues: "read" },
          `/issues?state=${input.state}&per_page=30`,
          { signal: abortSignal }
        )
        if (!Array.isArray(result)) {
          throw new Error("GitHub returned an invalid issues response.")
        }

        const query = input.query?.trim().toLowerCase()
        const issues = result
          .filter(
            (issue): issue is Record<string, unknown> =>
              isRecord(issue) && !("pull_request" in issue)
          )
          .filter((issue) => {
            if (!query) return true
            return `${asString(issue.title)} ${asString(issue.body)}`
              .toLowerCase()
              .includes(query)
          })
          .slice(0, 10)
          .map((issue) => ({
            number: asNumber(issue.number),
            title: asString(issue.title, "Untitled issue"),
            state: asString(issue.state),
            labels: Array.isArray(issue.labels)
              ? issue.labels
                  .filter(isRecord)
                  .map((label) => asString(label.name))
                  .filter(Boolean)
              : [],
            body: asString(issue.body).slice(0, 1200),
            url: asString(issue.html_url),
          }))

        return { issues }
      } catch (error) {
        return { error: getErrorMessage(error) }
      }
    },
  })
}

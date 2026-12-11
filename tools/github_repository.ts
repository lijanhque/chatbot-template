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

const repositoryPathSchema = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine(
    (path) =>
      !path.startsWith("/") &&
      path
        .split("/")
        .every((segment) => segment && segment !== "." && segment !== ".."),
    "Use a repository-relative path without dot segments."
  )

const inputSchema = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("details").describe("Get repository metadata."),
    ...repositoryFields,
  }),
  z.object({
    operation: z.literal("branches").describe("List repository branches."),
    ...repositoryFields,
  }),
  z.object({
    operation: z.literal("commits").describe("List recent repository commits."),
    ...repositoryFields,
    branch: z
      .string()
      .max(255)
      .optional()
      .describe("Optional branch name to limit the commits."),
  }),
  z.object({
    operation: z
      .literal("tree")
      .describe("List the repository file tree before reviewing its code."),
    ...repositoryFields,
    ref: z
      .string()
      .max(255)
      .optional()
      .describe(
        "Optional branch, tag, or commit; defaults to the default branch."
      ),
    path: repositoryPathSchema
      .optional()
      .describe("Optional repository-relative directory prefix."),
  }),
  z.object({
    operation: z
      .literal("files")
      .describe("Read a batch of repository files for code review."),
    ...repositoryFields,
    paths: z
      .array(repositoryPathSchema)
      .min(1)
      .max(8)
      .describe("Up to 8 repository-relative file paths to read in parallel."),
    ref: z.string().max(255).optional().describe("Optional branch or commit."),
  }),
  z.object({
    operation: z.literal("file").describe("Read a file from the repository."),
    ...repositoryFields,
    path: repositoryPathSchema.describe("Repository-relative file path."),
    ref: z.string().max(255).optional().describe("Optional branch or commit."),
  }),
])

export function createGitHubRepositoryTool(userId: string) {
  return tool({
    description:
      "Use this tool for source inspection in a connected GitHub repository. For repository insights or a code review, get details and the recursive tree, then read the README, manifests, important source, tests, and configuration using files in batches of up to 8. Continue with further batches while relevant paths remain and the review budget allows. Check each file's truncation/error status and the tree's truncated flag; never imply unread or truncated files were reviewed. Provide the owner and repository name separately.",
    inputSchema,
    outputSchema: z.union([
      z.object({ error: z.string() }),
      z.object({
        repository: z.object({
          fullName: z.string(),
          description: z.string(),
          defaultBranch: z.string(),
          stars: z.number(),
          forks: z.number(),
          url: z.string(),
        }),
      }),
      z.object({
        branches: z.array(
          z.object({ name: z.string(), protected: z.boolean() })
        ),
      }),
      z.object({
        commits: z.array(
          z.object({
            sha: z.string(),
            message: z.string(),
            author: z.string(),
            url: z.string(),
          })
        ),
      }),
      z.object({
        tree: z.array(
          z.object({
            path: z.string(),
            type: z.string(),
            size: z.number(),
            url: z.string(),
          })
        ),
        ref: z.string(),
        totalCount: z.number(),
        truncated: z.boolean(),
      }),
      z.object({
        files: z.array(
          z.union([
            z.object({
              path: z.string(),
              content: z.string(),
              truncated: z.boolean(),
              url: z.string(),
            }),
            z.object({ path: z.string(), error: z.string() }),
          ])
        ),
      }),
      z.object({
        file: z.object({
          path: z.string(),
          encoding: z.string(),
          content: z.string(),
          url: z.string(),
          truncated: z.boolean(),
        }),
      }),
    ]),
    execute: async (input, { abortSignal }) => {
      try {
        if (input.operation === "details") {
          const result = await requestGitHubRepositoryApi(
            userId,
            input.owner,
            input.repository,
            { contents: "read" },
            "",
            { signal: abortSignal }
          )
          if (!isRecord(result)) {
            throw new Error("GitHub returned invalid repository details.")
          }
          return {
            repository: {
              fullName: asString(
                result.full_name,
                `${input.owner}/${input.repository}`
              ),
              description: asString(result.description),
              defaultBranch: asString(result.default_branch),
              stars: asNumber(result.stargazers_count),
              forks: asNumber(result.forks_count),
              url: asString(result.html_url),
            },
          }
        }

        if (input.operation === "branches") {
          const result = await requestGitHubRepositoryApi(
            userId,
            input.owner,
            input.repository,
            { contents: "read" },
            "/branches?per_page=30",
            { signal: abortSignal }
          )
          if (!Array.isArray(result)) {
            throw new Error("GitHub returned an invalid branches response.")
          }
          return {
            branches: result.filter(isRecord).map((branch) => ({
              name: asString(branch.name),
              protected: branch.protected === true,
            })),
          }
        }

        if (input.operation === "commits") {
          const query = new URLSearchParams({ per_page: "10" })
          if (input.branch) query.set("sha", input.branch)
          const result = await requestGitHubRepositoryApi(
            userId,
            input.owner,
            input.repository,
            { contents: "read" },
            `/commits?${query.toString()}`,
            { signal: abortSignal }
          )
          if (!Array.isArray(result)) {
            throw new Error("GitHub returned an invalid commits response.")
          }
          return {
            commits: result.filter(isRecord).map((commit) => ({
              sha: asString(commit.sha),
              message: isRecord(commit.commit)
                ? asString(commit.commit.message).slice(0, 1000)
                : "",
              author:
                isRecord(commit.commit) && isRecord(commit.commit.author)
                  ? asString(commit.commit.author.name)
                  : "Unknown",
              url: asString(commit.html_url),
            })),
          }
        }

        if (input.operation === "tree") {
          let ref = input.ref
          if (!ref) {
            const repositoryResult = await requestGitHubRepositoryApi(
              userId,
              input.owner,
              input.repository,
              { contents: "read" },
              "",
              { signal: abortSignal }
            )
            if (!isRecord(repositoryResult)) {
              throw new Error("GitHub returned invalid repository details.")
            }
            ref = asString(repositoryResult.default_branch)
            if (!ref) {
              throw new Error("GitHub did not return a default branch.")
            }
          }

          const commitResult = await requestGitHubRepositoryApi(
            userId,
            input.owner,
            input.repository,
            { contents: "read" },
            `/commits/${encodeURIComponent(ref)}`,
            { signal: abortSignal }
          )
          if (
            !isRecord(commitResult) ||
            !isRecord(commitResult.commit) ||
            !isRecord(commitResult.commit.tree)
          ) {
            throw new Error(
              "GitHub could not resolve the requested repository ref."
            )
          }
          const treeSha = asString(commitResult.commit.tree.sha)
          if (!treeSha) {
            throw new Error(
              "GitHub did not return a tree for the requested ref."
            )
          }

          const result = await requestGitHubRepositoryApi(
            userId,
            input.owner,
            input.repository,
            { contents: "read" },
            `/git/trees/${encodeURIComponent(treeSha)}?recursive=1`,
            { signal: abortSignal }
          )
          if (!isRecord(result) || !Array.isArray(result.tree)) {
            throw new Error("GitHub returned an invalid repository tree.")
          }

          const entries = result.tree.filter(isRecord).filter((entry) => {
            if (!input.path) return true
            const prefix = input.path.replace(/\/+$/, "")
            const path = asString(entry.path)
            return path === prefix || path.startsWith(`${prefix}/`)
          })
          const tree = entries.slice(0, 200).map((entry) => {
            const path = asString(entry.path)
            const type = asString(entry.type)
            const urlPath = path.split("/").map(encodeURIComponent).join("/")
            const urlRef = ref.split("/").map(encodeURIComponent).join("/")

            return {
              path,
              type,
              size: asNumber(entry.size),
              url: `https://github.com/${input.owner}/${input.repository}/${type === "tree" ? "tree" : "blob"}/${urlRef}/${urlPath}`,
            }
          })

          return {
            tree,
            ref,
            totalCount: entries.length,
            truncated:
              result.truncated === true || entries.length > tree.length,
          }
        }

        if (input.operation === "files") {
          const files = await Promise.all(
            input.paths.map(async (path) => {
              try {
                const file = await readRepositoryFile(
                  userId,
                  input.owner,
                  input.repository,
                  path,
                  input.ref,
                  12_000,
                  abortSignal
                )
                return {
                  path: file.path,
                  content: file.content,
                  truncated: file.truncated,
                  url: file.url,
                }
              } catch (error) {
                return { path, error: getErrorMessage(error) }
              }
            })
          )

          return { files }
        }

        const file = await readRepositoryFile(
          userId,
          input.owner,
          input.repository,
          input.path,
          input.ref,
          20_000,
          abortSignal
        )
        return { file }
      } catch (error) {
        return { error: getErrorMessage(error) }
      }
    },
  })
}

async function readRepositoryFile(
  userId: string,
  owner: string,
  repository: string,
  path: string,
  ref: string | undefined,
  maxCharacters: number,
  abortSignal: AbortSignal | undefined
) {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/")
  const query = ref ? `?ref=${encodeURIComponent(ref)}` : ""
  const result = await requestGitHubRepositoryApi(
    userId,
    owner,
    repository,
    { contents: "read" },
    `/contents/${encodedPath}${query}`,
    { signal: abortSignal }
  )
  if (!isRecord(result) || result.type !== "file") {
    throw new Error(`The requested GitHub path is not a file: ${path}`)
  }

  const encoding = asString(result.encoding)
  const rawContent = asString(result.content)
  if (encoding !== "base64") {
    throw new Error(
      `GitHub did not provide inline content for ${path} (encoding: ${encoding || "missing"}). The file may exceed GitHub's contents API size limit.`
    )
  }
  const decodedContent = Buffer.from(
    rawContent.replace(/\s/g, ""),
    "base64"
  ).toString("utf8")

  return {
    path: asString(result.path, path),
    encoding,
    content: decodedContent
      .slice(0, maxCharacters)
      .split("\n")
      .map((line, index) => `${index + 1}: ${line}`)
      .join("\n"),
    truncated: decodedContent.length > maxCharacters,
    url: asString(result.html_url),
  }
}

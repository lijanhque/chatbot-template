import { type InferUITools, type UIDataTypes, type UIMessage } from "ai"

import { askUser } from "./ask_user"
import { githubRepo } from "./github_repo"
import { createGitHubIssuesTool } from "./github_issues"
import { createGitHubPullRequestsTool } from "./github_pull_requests"
import { createGitHubRepositoryTool } from "./github_repository"
import { getWebSearch } from "./web_search"
import { getParallelTools } from "@/lib/parallel"
import { getCodeExecutionTool } from "@/lib/code-execution"

const baseTools = {
  github_repo: githubRepo,
  ask_user: askUser,
}

type ChatTools = typeof baseTools & {
  github_issues: ReturnType<typeof createGitHubIssuesTool>
  github_pull_requests: ReturnType<typeof createGitHubPullRequestsTool>
  github_repository: ReturnType<typeof createGitHubRepositoryTool>
} & {
  web_search: NonNullable<ReturnType<typeof getWebSearch>>
  parallel_search: ReturnType<typeof getParallelTools>["parallel_search"]
  parallel_extract: ReturnType<typeof getParallelTools>["parallel_extract"]
  executeCode: ReturnType<typeof getCodeExecutionTool>
}

export const githubPluginIds = [
  "github-issues",
  "github-pull-requests",
  "github-repositories",
] as const

export const pluginIds = githubPluginIds

export type PluginId =
  | "github-issues"
  | "github-pull-requests"
  | "github-repositories"

export function getTools(modelId: string, userId: string) {
  const webSearch = getWebSearch(modelId)
  return {
    ...baseTools,
    github_issues: createGitHubIssuesTool(userId),
    github_pull_requests: createGitHubPullRequestsTool(userId),
    github_repository: createGitHubRepositoryTool(userId),
    ...getParallelTools(),
    executeCode: getCodeExecutionTool(),
    ...(webSearch ? { web_search: webSearch } : {}),
  }
}

export type ChatUIMessage = UIMessage<
  {
    // Milliseconds per reasoning part, keyed by its index in the message.
    reasoningDurations?: Record<number, number>
  },
  UIDataTypes,
  InferUITools<ChatTools>
>

export type ChatMessagePart = ChatUIMessage["parts"][number]

export type TextMessagePart = Extract<ChatMessagePart, { type: "text" }>

export type ReasoningMessagePart = Extract<
  ChatMessagePart,
  { type: "reasoning" }
>

export type SourceUrlPart = Extract<ChatMessagePart, { type: "source-url" }>

export type GithubRepoToolPart = Extract<
  ChatMessagePart,
  { type: "tool-github_repo" }
>

export type AskUserToolPart = Extract<
  ChatMessagePart,
  { type: "tool-ask_user" }
>

export type WebSearchToolPart = Extract<
  ChatMessagePart,
  { type: "tool-web_search" }
>

export type ParallelWebToolPart = Extract<
  ChatMessagePart,
  { type: "tool-parallel_search" | "tool-parallel_extract" }
>

export type CodeExecutionToolPart = Extract<
  ChatMessagePart,
  { type: "tool-executeCode" }
>

export type GitHubPluginToolPart = Extract<
  ChatMessagePart,
  {
    type:
      | "tool-github_issues"
      | "tool-github_pull_requests"
      | "tool-github_repository"
  }
>

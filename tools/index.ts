import { type InferUITools, type UIDataTypes, type UIMessage } from "ai"

import { askUser } from "./ask_user"
import { createCanvas } from "./canvas"
import {
  createReactCanvasTool,
  type CreateReactCanvasTool,
} from "./react-canvas"
import { extractDocument } from "./extract_document"
import { githubRepo } from "./github_repo"
import { createGitHubIssuesTool } from "./github_issues"
import { createGitHubPullRequestsTool } from "./github_pull_requests"
import { createGitHubRepositoryTool } from "./github_repository"
import { createGenerateFileTool } from "./generate_file"
import { presentReport } from "./present_report"
import { createResearchTool } from "./research"
import { getSupermemoryTools } from "./supermemory"
import { getWebSearch } from "./web_search"
import { createGoogleDocsTool } from "./google_docs"
import { createGoogleSheetsTool } from "./google_sheets"
import { getParallelTools, isParallelConfigured } from "@/lib/parallel"
import { getCodeExecutionTool } from "@/lib/code-execution"

const baseTools = {
  github_repo: githubRepo,
  ask_user: askUser,
}

type ChatTools = typeof baseTools & {
  github_issues: ReturnType<typeof createGitHubIssuesTool>
  github_pull_requests: ReturnType<typeof createGitHubPullRequestsTool>
  github_repository: ReturnType<typeof createGitHubRepositoryTool>
  google_docs: ReturnType<typeof createGoogleDocsTool>
  google_sheets: ReturnType<typeof createGoogleSheetsTool>
  research: ReturnType<typeof createResearchTool>
  searchMemories: ReturnType<typeof getSupermemoryTools>["searchMemories"]
  addMemory: ReturnType<typeof getSupermemoryTools>["addMemory"]
  extract_document: typeof extractDocument
  generate_file: ReturnType<typeof createGenerateFileTool>
  create_canvas: typeof createCanvas
  create_react_canvas: CreateReactCanvasTool
  present_report: typeof presentReport
} & {
  web_search?: NonNullable<ReturnType<typeof getWebSearch>>
  parallel_search?: ReturnType<typeof getParallelTools>["parallel_search"]
  parallel_extract?: ReturnType<typeof getParallelTools>["parallel_extract"]
  executeCode: ReturnType<typeof getCodeExecutionTool>
}

export const githubPluginIds = [
  "github-issues",
  "github-pull-requests",
  "github-repositories",
] as const

export const googlePluginIds = ["google-docs", "google-sheets"] as const

export const notionPluginIds = ["notion"] as const

export const pluginIds = [
  ...githubPluginIds,
  ...googlePluginIds,
  ...notionPluginIds,
] as const

export type PluginId = (typeof pluginIds)[number]

export function getTools(
  modelId: string,
  userId: string,
  options?: {
    codeExecutionEnabled?: boolean
    onAgentUsage?: (tokens: number) => void
  }
): ChatTools {
  const webSearch = getWebSearch()
  const parallelTools = isParallelConfigured() ? getParallelTools() : {}
  return {
    ...baseTools,
    github_issues: createGitHubIssuesTool(userId),
    github_pull_requests: createGitHubPullRequestsTool(userId),
    github_repository: createGitHubRepositoryTool(userId),
    google_docs: createGoogleDocsTool(userId),
    google_sheets: createGoogleSheetsTool(userId),
    research: createResearchTool({
      userId,
      codeExecutionEnabled: options?.codeExecutionEnabled,
      onUsage: options?.onAgentUsage,
    }),
    ...getSupermemoryTools(userId),
    extract_document: extractDocument,
    generate_file: createGenerateFileTool(userId),
    create_canvas: createCanvas,
    // Fresh instance per request so its one-call guard resets each turn.
    create_react_canvas: createReactCanvasTool(),
    present_report: presentReport,
    ...parallelTools,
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

export type GooglePluginToolPart = Extract<
  ChatMessagePart,
  { type: "tool-google_docs" | "tool-google_sheets" }
>

export type NotionPluginToolPart = Extract<
  ChatMessagePart,
  { type: "dynamic-tool" }
>

export type ResearchToolPart = Extract<
  ChatMessagePart,
  { type: "tool-research" }
>

export type MemoryToolPart = Extract<
  ChatMessagePart,
  {
    type: "tool-searchMemories" | "tool-addMemory"
  }
>

export type ExtractDocumentToolPart = Extract<
  ChatMessagePart,
  { type: "tool-extract_document" }
>

export type GenerateFileToolPart = Extract<
  ChatMessagePart,
  { type: "tool-generate_file" }
>

export type CanvasToolPart = Extract<
  ChatMessagePart,
  { type: "tool-create_canvas" }
>

export type ReactCanvasToolPart = Extract<
  ChatMessagePart,
  { type: "tool-create_react_canvas" }
>

export type PresentReportToolPart = Extract<
  ChatMessagePart,
  { type: "tool-present_report" }
>

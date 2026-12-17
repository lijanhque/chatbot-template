import {
  ToolLoopAgent,
  isStepCount,
  readUIMessageStream,
  toUIMessageStream,
  tool,
  type UIMessage,
} from "ai"
import { z } from "zod"

import { extractDocument } from "./extract_document"
import { getSupermemoryTools, isSupermemoryConfigured } from "./supermemory"
import { RESEARCH_SUBAGENT_MODEL_ID } from "@/lib/models"
import {
  isCodeExecutionConfigured,
  getCodeExecutionTool,
} from "@/lib/code-execution"
import { isParallelConfigured, getParallelTools } from "@/lib/parallel"
import { vertex } from "@/lib/vertex"
import {
  getAiSdkDocsSearch,
  getWebSearch,
} from "./web_search"

const MAX_RESEARCH_TASKS_PER_TURN = 6

const RESEARCH_SUBAGENT_INSTRUCTIONS = `You are a rigorous research agent. Complete the task autonomously and return your findings as your final response. That final response IS the deliverable: it will be handed back to the orchestrating agent, so make it a complete, self-contained summary.

How to work:
- Break the task into sub-questions when useful.
- Search broadly first using the configured search tools, then narrow based on what you find. Use different queries when the topic is ambiguous, fast-moving, comparative, or needs validation.
- For AI SDK questions, use ai_sdk_docs_search when available to find current official documentation, then use extract_document to read the most relevant page. If that specialized tool is unavailable, query the official ai-sdk.dev domain with an available search tool.
- Use parallel_extract to read the full text of relevant pages when available; use the results to decide what to extract next. Otherwise use extract_document for specific important URLs.
- Cross-check important claims across multiple sources whenever possible. Prefer recent and primary sources for news, releases, product changes, pricing, benchmarks, and policy updates.
- If you have memory tools, search memory for what is already known about the user or topic before searching, and save durable new facts worth remembering.

Final response requirements:
- Lead with the direct answer or conclusion in 1-3 sentences.
- Then the most important findings as short sections or bullet points, with concrete evidence (names, numbers, dates) from the sources.
- For comparative tasks, compare point-by-point.
- Clearly separate confirmed facts from tentative or conflicting signals, and state uncertainty when evidence is mixed, incomplete, or time-sensitive.
- End with a "Sources" list: title + URL for every source you actually relied on.
- Do not fabricate facts, sources, timelines, quotes, or consensus. If a claim could not be verified, say so plainly.
- Do not narrate your search steps; synthesize the findings.`

const VERIFICATION_INSTRUCTIONS = `Verification phase:
- Treat the supplied claims and cited sources as hypotheses, not established facts.
- Independently search for evidence, prioritizing primary sources and sources independent of those already supplied.
- For each important claim, report whether it is supported, contradicted, qualified, or still uncertain, and explain any material discrepancy.
- Return sources actually consulted with titles and URLs. Do not repeat a claim as verified when evidence is unavailable.`

export function createResearchTool(params: {
  userId: string
  codeExecutionEnabled?: boolean
  onUsage?: (tokens: number) => void
}) {
  const { userId, codeExecutionEnabled = false, onUsage } = params
  let researchTasksStarted = 0
  const webSearch = getWebSearch()
  const aiSdkDocsSearch = getAiSdkDocsSearch()
  const parallelSearchAvailable = isParallelConfigured()
  const searchDescription = [
    webSearch ? "Exa web search" : undefined,
    parallelSearchAvailable ? "Parallel web search and extraction" : undefined,
  ]
    .filter(Boolean)
    .join(" and ")

  return tool({
    description: `Delegate a self-contained research task to a dedicated subagent with ${searchDescription || "document extraction for supplied URLs"} and memory tools. Use this for web research, fact-finding, comparisons, and questions needing current or time-sensitive facts. Give the subagent one focused task; call it multiple times in parallel for independent sub-questions. Set phase to "verify" to independently check supplied claims and counter-evidence. It returns a complete summary with sources. At most ${MAX_RESEARCH_TASKS_PER_TURN} tasks can be delegated per Agent run.`,
    inputSchema: z.object({
      task: z
        .string()
        .describe(
          "The focused research task for the subagent, e.g. 'Compare pricing and limits of X and Y as of 2026'"
        ),
      context: z
        .string()
        .optional()
        .describe(
          "Relevant context to pass along: user constraints, preferences, or what has already been established"
        ),
      phase: z
        .enum(["research", "verify"])
        .optional()
        .describe(
          "Use verify for an independent evidence check of important claims and supplied sources."
        ),
    }),
    execute: async function* (
      { task, context, phase = "research" },
      { abortSignal }
    ) {
      if (researchTasksStarted >= MAX_RESEARCH_TASKS_PER_TURN) {
        throw new Error(
          `The per-Agent-run research limit of ${MAX_RESEARCH_TASKS_PER_TURN} tasks has been reached.`
        )
      }
      researchTasksStarted += 1

      const researchSubagent = new ToolLoopAgent({
        model: vertex.languageModel(RESEARCH_SUBAGENT_MODEL_ID),
        instructions: [
          RESEARCH_SUBAGENT_INSTRUCTIONS,
          phase === "verify" ? VERIFICATION_INSTRUCTIONS : undefined,
          !searchDescription
            ? "Web search is unavailable in this run. Do not claim that current facts were searched or verified; use extract_document only for URLs supplied in the task and state what remains unverified."
            : undefined,
        ]
          .filter(Boolean)
          .join("\n\n"),
        tools: {
          ...(isParallelConfigured() ? getParallelTools() : {}),
          ...(webSearch ? { web_search: webSearch } : {}),
          ...(aiSdkDocsSearch
            ? { ai_sdk_docs_search: aiSdkDocsSearch }
            : {}),
          ...(codeExecutionEnabled && isCodeExecutionConfigured()
            ? { executeCode: getCodeExecutionTool() }
            : {}),
          extract_document: extractDocument,
          ...(isSupermemoryConfigured() ? getSupermemoryTools(userId) : {}),
        },
        stopWhen: isStepCount(25),
        maxRetries: 2,
        // Subagent model is OpenRouter Meta Muse (see RESEARCH_SUBAGENT_MODEL_ID
        // in lib/models.ts); reasoning option mirrors the main agent.
        providerOptions: {
          openrouter: { reasoning: { effort: "medium" } },
        },
      })

      const result = await researchSubagent.stream({
        prompt: context ? `${task}\n\nContext:\n${context}` : task,
        abortSignal,
      })

      if (onUsage) {
        void result.totalUsage.then(
          (usage) =>
            onUsage(
              usage.totalTokens ??
                (usage.inputTokens ?? 0) + (usage.outputTokens ?? 0)
            ),
          () => undefined
        )
      }

      for await (const message of readUIMessageStream({
        stream: toUIMessageStream({
          stream: result.stream,
          sendReasoning: true,
          sendSources: true,
        }),
      })) {
        yield message
      }
    },
    toModelOutput: ({ output }) => {
      const parts = (output as UIMessage)?.parts ?? []
      const textParts = parts
        .filter(
          (part): part is Extract<typeof part, { type: "text" }> =>
            part.type === "text"
        )
        .map((part) => part.text)
        .filter(Boolean)
      const summary =
        textParts.at(-1) ?? "Research completed without a text summary."

      const sourceUrls = [
        ...new Set(
          parts
            .filter(
              (part): part is Extract<typeof part, { type: "source-url" }> =>
                part.type === "source-url"
            )
            .map((part) => part.url)
        ),
      ]

      return {
        type: "text" as const,
        value:
          sourceUrls.length > 0
            ? `${summary}\n\nSources consulted:\n${sourceUrls.map((url) => `- ${url}`).join("\n")}`
            : summary,
      }
    },
  })
}

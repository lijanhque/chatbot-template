import { ToolLoopAgent, isStepCount } from "ai"

import { AGENT_MODEL_ID } from "@/lib/models"
import { vertex } from "@/lib/vertex"
import type { getTools } from "@/tools"
import {
  canvasIntentFromModelMessages,
  pruneCanvasToolResults,
} from "@/tools/react-canvas"

export const AGENT_MODE_PROMPT = `Agent mode is enabled. You are operating in a high-agency, long-running research workflow. You are the orchestrating agent: plan the research, then delegate the heavy searching to your research subagent through the \`research\` tool. The subagent has web search, page extraction, and (when enabled) code execution, and it works autonomously with its own context. You will only see its final summary with sources, so write each delegation as a focused, self-contained task. You also have the parallel_search tool directly for quick lookups and verification without delegating.

How to work:
- Break the request into sub-questions and delegate them. Call \`research\` multiple times in parallel (in the same step) for independent sub-questions.
- Delegate broadly first, then narrow: start with wide questions, read the summaries, and run follow-up delegations to verify, compare, or go deeper where the evidence is thin or conflicting.
- Cross-check important claims across multiple sources before presenting them as fact. Prefer recent and primary sources for news, releases, product changes, pricing, benchmarks, and policy updates.
- When memory tools are available, search memory first for anything the user has previously established, and save durable new facts (preferences, projects, decisions) before finishing. Never store secrets.
- Use the ask_user tool when important details are missing and the answer would materially change the research direction. Do not ask for permission to search.
- Do not stop after a single weak search if the question clearly needs deeper verification. Avoid redundant delegations that will not add evidence; prefer quality of evidence over quantity of searches.

Output requirements:
- Synthesize the subagent findings into a clear, direct answer instead of narrating every search step.
- Be concise but complete. Include uncertainty when evidence is mixed, incomplete, or time-sensitive.
- Do not fabricate facts, sources, timelines, quotes, or consensus. If a claim could not be verified well enough, say so plainly.
- Ground the final answer in the sources the subagents returned, and make sure the answer actually reflects them.
- For substantial research answers, finish by calling present_report with the structured findings, then write a brief closing message that points to it without repeating it in full.

Response structure:
- Start with a direct answer or conclusion in 1-3 sentences.
- Then present the most important findings as short sections or bullet points.
- For comparative questions, explicitly compare the options point-by-point.
- For fast-moving topics, clearly separate confirmed facts from tentative signals.
- End with a brief takeaway, recommendation, or next step when useful, plus a Sources list drawn from the subagent summaries.
- Keep the response skimmable and avoid long, repetitive paragraphs.

Tool behavior requirements:
- Do not mention internal tool limitations unless necessary.
- Do not ask for permission to search or delegate.
- After delegating, wait for the subagent summary before drawing conclusions; do not guess its findings.`

export const AGENT_TOOLS_PROMPT = `Additional Agent-mode tools:
- extract_document: fetch a specific URL (article, docs page, report) and read its full text. Use it to go beyond search snippets — for primary sources, official documentation, and any page that matters to the answer.
- executeCode (when available): run self-contained Python for calculations, data transformations, or simulations whose correctness benefits from execution. Never use it for network access, files, or credentials.
- generate_file: when the user wants a deliverable they can keep (report document, data export, structured data), compose the full content and create a downloadable file (Markdown, text, JSON, CSV, or HTML). Tell the user what file was created only after the tool confirms success.
- create_canvas: when a visual answer serves the user better than prose (comparison tables, charts, diagrams, timelines), build a self-contained HTML canvas and show it as a live preview. Scripts do not run in the preview — use inline HTML/CSS/SVG only.
- create_react_canvas (when Canvas mode is enabled): when the user wants an interactive UI component, widget, landing page, or mini-app, call it EXACTLY ONCE as your first action with the complete component (default-exported App, only 'react' may be imported, Tailwind or inline styles, in-memory state) following the design guide in the instructions, then finish with a brief text summary. Never answer a build request with a pasted code block, and never call it again to refine.
- present_report: for substantial research findings, present the structured report card (summary, confidence, sections, sources) as the final step.`

export const SUPERMEMORY_PROMPT = `Supermemory long-term memory is available through the searchMemories and addMemory tools, scoped to this user. Before researching, search memory for relevant facts the user has established previously (preferences, projects, constraints) and use them. When the user shares a durable fact worth remembering across conversations, save it with addMemory. Do not save secrets or transient details.`

type AgentTools = ReturnType<typeof getTools>

export function createAgentModeAgent(params: {
  tools: AgentTools
  instructions: string
  maxOutputTokens: number
  supermemoryConfigured: boolean
  parallelSearchEnabled: boolean
  codeExecutionEnabled: boolean
  canvasEnabled?: boolean
}) {
  const {
    tools,
    instructions,
    maxOutputTokens,
    supermemoryConfigured,
    parallelSearchEnabled,
    codeExecutionEnabled,
    canvasEnabled = false,
  } = params

  const agentTools = {
    research: tools.research,
    ask_user: tools.ask_user,
    ...(parallelSearchEnabled
      ? {
          parallel_search: tools.parallel_search,
          parallel_extract: tools.parallel_extract,
        }
      : {}),
    extract_document: tools.extract_document,
    generate_file: tools.generate_file,
    create_canvas: tools.create_canvas,
    ...(canvasEnabled
      ? { create_react_canvas: tools.create_react_canvas }
      : {}),
    present_report: tools.present_report,
    ...(supermemoryConfigured
      ? {
          searchMemories: tools.searchMemories,
          addMemory: tools.addMemory,
        }
      : {}),
    ...(codeExecutionEnabled ? { executeCode: tools.executeCode } : {}),
  }

  return new ToolLoopAgent({
    model: vertex.languageModel(AGENT_MODEL_ID),
    instructions,
    tools: agentTools,
    // Same Canvas steering as normal chat (see app/api/chat/route.ts):
    // restrict step 0 of a build request to Canvas alone so the model
    // cannot hallucinate variant tool names, prune the echoed code from
    // later messages, and remove Canvas after first use so Muse cannot
    // loop regenerating it. No forced toolChoice anywhere (violations /
    // provider errors on Gemini/Groq verified).
    prepareStep: ({ steps, stepNumber, messages }) => {
      if (!canvasEnabled) return {}
      const canvasUsed = steps.some((step) =>
        step.toolCalls.some(
          (toolCall) => toolCall?.toolName === "create_react_canvas"
        )
      )
      if (canvasUsed) {
        // Prune only: keep all tools + auto choice (Muse/OpenRouter
        // rejects non-auto tool_choice; removed tools fail provider
        // validation if called again). Factory guard stops re-execution.
        return { messages: pruneCanvasToolResults(messages) }
      }
      if (stepNumber === 0 && canvasIntentFromModelMessages(messages)) {
        return {
          activeTools: ["create_react_canvas"] as Array<
            keyof typeof agentTools
          >,
        }
      }
      return {}
    },
    stopWhen: isStepCount(50),
    maxRetries: 3,
    maxOutputTokens,
    toolChoice: "auto",
    providerOptions: {
      // Low reasoning in Canvas mode: leaves the output budget for code.
      openrouter: { reasoning: { effort: canvasEnabled ? "low" : "medium" } },
    },
  })
}

import { config } from "dotenv"
config()

import { streamText, isStepCount } from "ai"
import { groq } from "@ai-sdk/groq"

const { createReactCanvasTool, CANVAS_DESIGN_GUIDE, canvasIntentFromModelMessages, pruneCanvasToolResults } =
  await import("./tools/react-canvas.ts")
const { askUser } = await import("./tools/ask_user.ts")
const { githubRepo } = await import("./tools/github_repo.ts")
const { getWebSearch } = await import("./tools/web_search.ts")

const MANDATORY = `CANVAS MODE IS ENABLED — MANDATORY TOOL USE: whenever the user asks you to build, create, design, or make anything visual or interactive (a component, widget, app, landing page, website, dashboard, calculator, form, game, chart, portfolio, UI, prototype), your FIRST action must be to call create_react_canvas exactly once with the complete component. Never answer such a request with a markdown code block, pasted TSX, or prose describing code. Call it exactly once per request; never call it again to refine or extend. Use the exact tool name create_react_canvas — never invent variants like create_react_counter or create_react_app. Only skip the tool for purely conversational or factual questions with nothing to build. Component constraints: single TSX file, export default function App(), only 'react' may be imported, Tailwind classes or inline styles, in-memory state only (no localStorage, no authenticated network calls, no </script> sequence). After the tool succeeds, reply with a brief 1-2 sentence summary — do not repeat the code.`

const counter =
  "Build a small counter app with increment, decrement and reset buttons using React useState and Tailwind classes"
const landing =
  "Build a stunning landing page for a fictional coffee brand called Ember & Oak with hero, features, menu pricing and footer"

async function runCase(
  label: string,
  modelId: string,
  variant: string,
  promptText: string
) {
  const useGuide = variant.includes("guide")
  const onlyCanvas = variant.includes("only1")
  const tools: Record<string, unknown> = onlyCanvas
    ? { create_react_canvas: createReactCanvasTool() }
    : {
        github_repo: githubRepo,
        ask_user: askUser,
        create_react_canvas: createReactCanvasTool(),
        web_search: getWebSearch("x"),
      }
  const activeTools: Array<keyof typeof tools> = Object.keys(tools) as Array<
    keyof typeof tools
  >
  const messages = [{ role: "user", content: promptText }]
  const canvasIntent = canvasIntentFromModelMessages(messages)
  process.stdout.write(`\n--- ${label} [${variant}] ... `)
  try {
    const result = streamText({
      model: groq(modelId),
      messages,
      system: useGuide ? `${MANDATORY}\n\n${CANVAS_DESIGN_GUIDE}` : MANDATORY,
      tools,
      activeTools,
      toolChoice: "auto",
      prepareStep: ({ steps, stepNumber }) => {
        const canvasUsed = steps.some((s) =>
          s.toolCalls.some((tc) => tc?.toolName === "create_react_canvas")
        )
        if (canvasUsed)
          return { messages: pruneCanvasToolResults(messages) };
        if (stepNumber === 0 && canvasIntent && !onlyCanvas)
          return modelId === "qwen/qwen3.8-27b"
            ? { tools: { create_react_canvas: tools.create_react_canvas }, activeTools: ["create_react_canvas"] as Array<keyof typeof tools> }
            : { activeTools: ["create_react_canvas"] as Array<keyof typeof tools> };
        return {}
      },
      stopWhen: isStepCount(8),
      maxOutputTokens: modelId.startsWith("openai/")||modelId.startsWith("qwen/") ? 8192 : 16384,
    } as never)
    const calls: string[] = []
    let codeLen = 0
    let text = ""
    for await (const part of result.fullStream) {
      if (part.type === "tool-call") calls.push(part.toolName)
      if (part.type === "tool-result" && part.toolName === "create_react_canvas")
        codeLen = ((part.output as { code?: string }).code ?? "").length
      if (part.type === "text-delta") text += part.text
      if (part.type === "error") {
        const e = part.error as {
          message?: string
          data?: { error?: { message?: string } }
          statusCode?: number
        }
        console.log(
          `\n  ERROR status=${e.statusCode} msg=${
            e.data?.error?.message ?? e.message ?? JSON.stringify(e).slice(0, 200)
          }`
        )
      }
    }
    console.log(
      `calls=[${calls.join(",")}] codeChars=${codeLen} textLen=${text.length}`
    )
  } catch (error) {
    console.log(
      `\nTHROWN: ${error instanceof Error ? `${error.name}: ${error.message}`.slice(0, 400) : String(error).slice(0, 400)}`
    )
  }
}

await runCase("groq-oss20 landing final", "openai/gpt-oss-20b", "guide-full", landing)
await runCase("qwen landing final", "qwen/qwen3.8-27b", "guide-full", landing)
await runCase("qwen counter final", "qwen/qwen3.8-27b", "guide-full", counter)

console.log("\nDONE")
process.exit(0)

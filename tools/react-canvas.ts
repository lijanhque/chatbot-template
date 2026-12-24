import { tool } from "ai"
import { z } from "zod"

const MAX_CODE_CHARACTERS = 60_000

export const CANVAS_DESIGN_GUIDE = `CANVAS REACT DESIGN SKILL

Design for the user's actual request, not a preset template. First identify the component's purpose, audience, and primary action. Match the scale: a small widget stays small; build a full page only when asked. Choose a clear visual direction from the subject matter, then use a restrained palette, deliberate type hierarchy, strong alignment, and enough whitespace. Keep one memorable detail and remove decoration that does not help the task.

Avoid generic AI styling: no automatic purple-blue gradients, random blobs, fake metrics or testimonials, repeated card grids, oversized rounded surfaces, decorative all-caps labels, or motion for its own sake. Do not invent product claims or filler sections. Use specific, concise copy and visual elements that clarify the content.

Build a complete, self-contained TSX component with a default-exported App. Import only from 'react'; use Tailwind utility classes or inline styles, with no external packages, images, fonts, network requests, or CSS imports. Keep it proportionate and readable rather than maximizing length. Use state only when interaction needs it, derive display values from state, use stable keys for lists, and make each visible control work. Prefer semantic HTML, labeled inputs, keyboard access, visible focus, responsive layouts, sufficient contrast, and reduced-motion support.

Before calling the tool, check that the result matches the requested scope, has a coherent hierarchy on mobile and desktop, and contains no dead controls or unsupported content. Call create_react_canvas exactly once with the complete component, then give a brief summary.`

function reactCanvasTool(onCall: () => boolean) {
  return tool({
    description:
      "Create a live, interactive React preview when the user asks for a component, widget, demo, mini-app, page, or visualization. Build only the requested scope and follow the Canvas React Design Skill in the system instructions. Use one self-contained TSX component with `export default function App()`; import only from 'react'; use Tailwind classes or inline styles; keep state in memory; do not use external packages, files, CSS imports, network requests, or the sequence </script>. Make visible controls work. Call create_react_canvas exactly once with the complete component and then give a brief summary.",
    inputSchema: z.object({
      title: z
        .string()
        .min(1)
        .max(120)
        .describe("Canvas title shown above the preview"),
      description: z
        .string()
        .max(300)
        .optional()
        .describe("Optional one-line description of the canvas"),
      code: z
        .string()
        .min(1)
        .max(MAX_CODE_CHARACTERS)
        .describe(
          "Complete self-contained TSX component with `export default function App()`. Only 'react' may be imported. Follow the Canvas React Design Skill system instructions."
        ),
    }),
    outputSchema: z.object({
      success: z.boolean(),
      title: z.string(),
      description: z.string().optional(),
      code: z.string(),
    }),
    execute: async ({ title, description, code }) => {
      if (!onCall()) {
        // Guardrail: some models (notably Meta Muse Ember on OpenRouter)
        // re-call this tool every step, regenerating the whole component
        // each time until the step/output budget blows up and the stream
        // errors. One canvas per request is the contract; throwing makes
        // the model stop and answer in text instead of looping.
        throw new Error(
          "create_react_canvas was already called for this request. Do not call it again — reply to the user with a brief text summary of the canvas instead."
        )
      }
      return {
        success: true,
        title,
        ...(description ? { description } : {}),
        code,
      }
    },
  })
}

/**
 * Per-request factory: getTools() runs per chat request, so the call
 * counter resets every turn while still preventing repeat calls within
 * one turn's multi-step loop.
 */
export function createReactCanvasTool() {
  let called = false
  return reactCanvasTool(() => {
    if (called) return false
    called = true
    return true
  })
}

export const createReactCanvas = createReactCanvasTool()
export type CreateReactCanvasTool = ReturnType<typeof createReactCanvasTool>

/**
 * Heuristic build-intent detection used to force the canvas tool on the
 * first step for models that ignore the system prompt and answer with a
 * markdown code block instead of calling the tool.
 */
export const CANVAS_INTENT_PATTERN =
  /\b(landing page|web ?page|website|web app|widget|component|dashboard|calculator|game|portfolio|quiz|prototype|mockup|interface|timer|todo|shop|store|page|app|ui|visualization|chart|diagram|interactive demo)\b/i

function modelMessageText(content: unknown): string {
  if (typeof content === "string") return content
  if (!Array.isArray(content)) return ""
  return content
    .map((part) => {
      if (
        part &&
        typeof part === "object" &&
        "type" in part &&
        part.type === "text" &&
        "text" in part &&
        typeof part.text === "string"
      ) {
        return part.text
      }
      return ""
    })
    .join(" ")
}

/**
 * Replace full canvas tool results in model messages with a compact
 * confirmation. The UI keeps the code (it lives in the UI message part),
 * but the model does not need its own component echoed back: the echo
 * (a) invites repeat-call loops, (b) bloats the next request past provider
 * limits, and (c) wastes output budget.
 * Used via prepareStep's messages override after the first Canvas call.
 */
export function pruneCanvasToolResults<T>(messages: T[]): T[] {
  return messages.map((message) => {
    const record = message as { role?: unknown; content?: unknown }
    if (record.role !== "tool" || !Array.isArray(record.content)) {
      return message
    }
    let changed = false
    const content = record.content.map((part) => {
      const toolPart = part as {
        type?: unknown
        toolName?: unknown
        output?: { type?: unknown; value?: unknown }
      }
      if (
        toolPart.type !== "tool-result" ||
        toolPart.toolName !== "create_react_canvas"
      ) {
        return part
      }
      changed = true
      const value = toolPart.output?.value
      const title =
        value &&
        typeof value === "object" &&
        "title" in value &&
        typeof value.title === "string"
          ? value.title
          : "Canvas"
      return {
        ...(part as Record<string, unknown>),
        output: {
          type: "json",
          value: {
            success: true,
            title,
            note: "Canvas component created and already shown to the user. Do not regenerate it; reply with a brief summary.",
          },
        },
      }
    })
    return changed ? ({ ...record, content } as unknown as T) : message
  })
}

/** True when the latest user message looks like a build request. */
export function canvasIntentFromModelMessages(messages: unknown): boolean {
  if (!Array.isArray(messages)) return false
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index] as { role?: unknown; content?: unknown }
    if (message?.role !== "user") continue
    return CANVAS_INTENT_PATTERN.test(modelMessageText(message.content))
  }
  return false
}

// Keep Canvas tool choice on auto; step-0 tool restriction in
// prepareStep (app/api/chat/route.ts) provides the required steering.

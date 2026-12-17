import { tool } from "ai"
import { z } from "zod"

const MAX_CODE_CHARACTERS = 60_000

/**
 * Professional design system injected into the system prompt whenever
 * Canvas mode is on. Written as concrete, copy-able recipes because the
 * free-tier models used here (Meta Muse Ember, NVIDIA Nemotron Nano)
 * produce generic output from vague instructions like "make it beautiful";
 * explicit class strings and a section checklist raise the floor a lot.
 */
export const CANVAS_DESIGN_GUIDE = `CANVAS DESIGN GUIDE — build every canvas like an award-winning product designer + senior front-end engineer, not a template demo:

WORKFLOW & HARD RULES
- Call create_react_canvas EXACTLY ONCE per user request, with the complete final component. Never call it again to refine, extend, or fix; after it succeeds, reply with a 1-2 sentence summary only.
- Single TSX file, default-exported App. Only 'react' may be imported. Small helper components in the same file are encouraged.
- Keep code compact and data-driven: define data arrays (features, plans, menu items, testimonials) and .map() them; extract repeated class strings into consts (e.g. const BTN = "..."). Target under ~400 lines — complete and polished beats sprawling. Never stop mid-component.
- Every interactive element must WORK: buttons change state, tabs switch panels, forms validate and show a success state, FAQ items expand. No dead buttons, no href="#" placeholders, no lorem ipsum — write realistic copy with specific numbers and believable details.
- No external images, fonts, or URLs. Visuals come from CSS gradients, blur blobs, SVG shapes/patterns and inline SVG icons (write tiny path icons yourself, stroke="currentColor" strokeWidth={2} fill="none"). Avoid emojis in professional UI.

VISUAL SYSTEM (apply consistently to every canvas)
- Pick ONE accent color and sophisticated neutrals, e.g. warm stone/amber for coffee, emerald for finance, rose for beauty, sky for travel. NEVER cliché purple-blue gradients, NEVER pure gray text everywhere. Alternate white / slate-50 / stone-50 sections; dark sections (slate-950/stone-900) for contrast bands like hero glow or final CTA.
- Typography: headlines "text-4xl md:text-6xl font-extrabold tracking-tight text-slate-900 leading-[1.05]"; section titles "text-3xl md:text-4xl font-bold tracking-tight"; body "text-slate-600 leading-relaxed"; eyebrow labels above titles: "text-sm font-bold uppercase tracking-widest text-<accent>-600".
- Spacing rhythm: sections "py-20 md:py-28", inner container "mx-auto max-w-7xl px-6". Generous whitespace is what makes design look expensive — when in doubt, add padding.
- Surfaces: cards "rounded-3xl border border-slate-200 bg-white p-8 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"; primary button "rounded-full bg-<accent>-600 px-6 py-3 font-semibold text-white shadow-lg shadow-<accent>-600/25 transition hover:-translate-y-0.5 hover:bg-<accent>-500"; secondary button "rounded-full border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-800 transition hover:border-slate-900".
- Radius + shadow language must be consistent within the page (all rounded-3xl cards, pill buttons, soft shadows).

LANDING PAGE ANATOMY (include the parts that fit the request; a small widget needs only its hero + content + footer-free polish)
1. Sticky nav: "sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur" with logo mark + name, 3-4 links, one primary CTA button. Mobile: simple wrap or hide links (canvas has no router).
2. Hero: centered or split layout; small pill badge ("● New: ..." with animate-pulse dot), huge headline with ONE accent-colored or gradient-text phrase, one-sentence subcopy, dual CTAs (primary + secondary), then a product visual: a styled mock card/window, dashboard skeleton, or interactive widget — never a bare screenshot placeholder. Add a stats row (4.9/5, 12k+ users, etc.) or avatar cluster made of colored initial circles.
3. Logo/proof strip: row of fictional wordmarks in slate-400 font-semibold.
4. Features: eyebrow + title + 3-6 cards in "grid gap-6 md:grid-cols-3" (or bento grid mixing md:col-span-2), each with icon in a tinted rounded-2xl square, title, 1-2 sentence copy.
5. Interactive showcase: tabs, slider, configurator, cart, quiz, chart (bars built from divs with heights in %), or before/after — something the user can play with.
6. Testimonials: 2-3 cards, stars via SVG, quote, name + role, initial avatar.
7. Pricing (if relevant): 3 tiers, middle highlighted ("scale-105 ring-2 ring-<accent>-600" + Most popular badge), feature lists with check SVGs, working monthly/yearly toggle that changes prices.
8. FAQ: accordion with useState (chevron rotates, max-h transition).
9. Final CTA band: dark rounded-[2.5rem] panel with gradient glow blobs, headline, email input + button with success state.
10. Footer: logo, columns of links, copyright line.

ANIMATION & MOTION (stunning but tasteful)
- Define keyframes once in a <style> tag inside the component, e.g. fade-up, float, marquee, pulse-soft, shimmer. Apply with Tailwind arbitrary values: className="animate-[fade-up_0.8s_ease_both]" and stagger with style={{ animationDelay: "120ms" }}.
- Hero entrance: badge → headline → subcopy → CTAs → visual, staggered fade-up.
- Ambient motion: two blurred gradient blobs "absolute rounded-full blur-3xl opacity-30 animate-[float_9s_ease-in-out_infinite]" behind hero; a slow marquee for logos/quotes.
- Micro-interactions everywhere: hover:-translate-y-1 hover:shadow-xl on cards, hover:scale-105 on icons/images, transition-all duration-300 on buttons, group-hover arrow translate-x.
- Animated counters: useEffect + setInterval counting up when a stat mounts.
- Respect prefers-reduced-motion via the <style> media query disabling animations.

RESPONSIVE & ACCESSIBILITY
- Mobile-first: stack everything, grids single-column until md:; buttons min height py-3 (touch-friendly); test headline wraps gracefully (leading none too tight).
- Contrast: body text slate-600 or darker on light, white/slate-300 on dark. Focus states: focus:outline-none focus:ring-2 ring-<accent>-500 on inputs/buttons.

QUALITY CHECK BEFORE CALLING THE TOOL
Clear hierarchy within 3 seconds; one accent color used consistently; generous consistent spacing; realistic specific copy (names, numbers, prices); every control works; mobile layout stacks cleanly; code complete and under ~400 lines. If a section would be filler, cut it and polish what remains.`

function reactCanvasTool(onCall: () => boolean) {
  return tool({
    description:
      "Create an interactive React canvas artifact: a single-file TSX component the user can use and interact with live in the chat (state, hooks, events all work). Use when the user asks for a UI component, widget, interactive demo, mini-app, landing page, calculator, form, game, or visualization they should play with rather than just read. Call this tool by its exact name create_react_canvas, EXACTLY ONCE per user request with the complete final component, then reply with a brief summary — never call it again to refine or extend, and never invent variant tool names. Rules: one self-contained TSX file with `export default function App()`; the ONLY allowed import is from 'react' (no other packages, files, or CSS imports — draw icons with inline SVG); style with Tailwind utility classes or inline styles following the design guide; keep all state in memory (no localStorage, no fetch to authenticated endpoints — the preview runs in a sandboxed frame); never emit the sequence </script> in the code; keep the code compact and data-driven (arrays + .map(), shared class-string consts), under ~400 lines.",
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
          "Complete single-file TSX component with `export default function App()`. Only 'react' may be imported. Compact, data-driven, professional design per the system-prompt design guide."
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
 * (a) invites repeat-call loops (Muse regenerates its own code),
 * (b) bloats the next request past provider per-minute limits (verified
 * Groq gpt-oss step-2 413s), and (c) wastes output budget everywhere.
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

// Note: no model gets a forced toolChoice for Canvas. Provider testing
// showed named choices throw AI_ToolChoiceViolationError on models that
// ignore them (Gemini Flash Lite), and "required" itself errors on Groq
// gpt-oss. Auto choice + mandatory prompt + step-0 tool restriction in
// prepareStep (app/api/chat/route.ts) is the reliable combination.

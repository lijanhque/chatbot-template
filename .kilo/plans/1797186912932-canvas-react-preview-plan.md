# Canvas Mode (React preview) + 1M daily token limit — Implementation Plan

## Context found in codebase (contradicts parts of the request)

- A canvas already exists but is **HTML-only, Agent-mode-only, scripts disabled**: `tools/canvas.ts` (`create_canvas`, inline HTML/CSS/SVG, max 60k chars), rendered by `CanvasPart` in `components/parts/agent-tools-part.tsx:230` as `<iframe sandbox="" srcDoc={html}>` with no fullscreen/download. Agent mode only gets it via `lib/agent.ts:79`. Normal chat never sees it.
- `PresentReportPart` (`agent-tools-part.tsx:365`) already implements the exact fullscreen-dialog + download-menu pattern needed (Base UI `Dialog` inset-0 at :503, `downloadTextFile` helper at :353, slugify at :282) — reuse it, don't reinvent.
- There is **no server JS/React sandbox**: `lib/code-execution.ts` runs Python via Vercel (`ai-sdk-tool-code-execution`, gated on `VERCEL_OIDC_TOKEN`). Compiling React server-side would mean a new compile service; instead compile in the browser and run the result in a sandboxed iframe (see Decision 1).
- Prompt "+" dropdown lives in `components/prompt-form.tsx:787-839` (Agent mode / upload / Parallel search / Python execution checkbox items + active chips above the textarea at :698-751). New Canvas item follows the Parallel/Python pattern exactly.
- Token limit today: `FREE_TIER.monthlyTokenLimit = 500_000` (`lib/account.ts:15`), stored monthly in `token_usage` keyed `(userId, periodStart='YYYY-MM-01')` (`db/schema.ts:155`), enforced atomically in `reserveTokenBudget` (`lib/account.ts:85`), shown in sidebar (`components/chat.tsx:491-538`).

## Decisions & assumptions (user dismissed the clarifying question and said "continue" — proceed on these)

1. **Token limit: replace monthly with daily.** `500k/month` → `1,000,000/day` (UTC), per user. NOT "keep monthly + add daily cap" (that would make the daily cap meaningless). ⚠️ Cost note: 1M/day ≈ up to 30M/month/user is ~60× the current free allowance; flag to user before shipping if they want a lower figure.
2. **Compile client-side, execute in sandboxed iframe.** Host page transpiles the model's TSX with `@babel/standalone` (lazy `dynamic import()` so it never loads for normal chats), rewrites `react` imports to esm.sh ESM URLs, and injects as `<script type="module">` in an iframe `srcDoc` with `sandbox="allow-scripts"` and **no** `allow-same-origin` / `allow-popups` / `allow-top-navigation` (opaque origin — generated code cannot touch cookies, session, or parent DOM). Server sandbox explicitly out of scope: latency, cost, and no existing JS compile infra.
3. **Single-file React component only** (v1): model returns one TSX string, default-exports `App`, imports only from `"react"`, Tailwind classes or inline styles. No multi-file projects, no arbitrary npm packages, no file-system access.
4. **New tool, don't mutate `create_canvas`** — changing its input schema risks `validateUIMessages` rejecting stored history on resend. New `create_react_canvas` tool; existing HTML canvas untouched.
5. **Canvas is a non-exclusive toggle** like Parallel/Python (not like Agent mode): combinable with model choice and plugins, state-only (not persisted), no env/config gate (compilation is client-side).

## Ordered tasks

### 1. Daily token limit (replace monthly) — `lib/account.ts`, `components/chat.tsx`, `app/api/chat/route.ts`

- `lib/account.ts`: rename/replace `monthlyTokenLimit: 500_000` with `dailyTokenLimit: 1_000_000` in `FREE_TIER` (:13-17). **No DB migration needed**: reuse `token_usage` with `periodStart = getUtcDayStart()` (`YYYY-MM-DD`, already exists at :19) instead of `getUtcMonthStart()` in `reserveTokenBudget` (:90) and `getAccountUsage` (:52). Old monthly rows are simply never read again (keep for audit, don't delete).
- Keep the atomic guard in `reserveTokenBudget` (`setWhere ... <= limit` at :126) with the new constant; `settleTokenBudget`/`releaseTokenBudget` signatures unchanged (periodStart is passed through).
- `getAccountUsage` returns `dailyTokenLimit` instead of `monthlyTokenLimit`; update `ChatUsage` type (`components/chat.tsx:73-78`) and sidebar card (:502-537): `used / dailyTokenLimit`, progressbar aria-labels, "tokens remaining **today**".
- `app/api/chat/route.ts:229`: error text "monthly free-token limit" → "daily free-token limit".
- Grep sweep for `monthlyTokenLimit` afterwards — zero hits expected.

### 2. New tool `create_react_canvas` — `tools/react-canvas.ts` (new), `tools/index.ts`

- Mirror `tools/canvas.ts` structure: `tool({ description, inputSchema, outputSchema, execute })`.
  - Input: `title` (1-120), `description?` (max 300), `code` (TSX string, 1-60_000 chars, describe: "complete single-file TSX component, `export default function App()`, may import only from 'react', Tailwind classes or inline styles, no other imports, no `</script>` sequence").
  - Output: `{ success, title, description?, code }` (echo input; persistence via message `parts` jsonb is automatic).
  - Description must tell the model: interactive React preview in chat, hooks/events work, scripts run **only** inside a sandbox — no network calls to authenticated APIs, no `localStorage` reliance (opaque origin throws on storage — instruct in-memory state).
- `tools/index.ts`: add to `ChatTools` intersection (:23-39) and `getTools()` return (:61-80) as `create_react_canvas`; export `ReactCanvasToolPart = Extract<ChatUIMessage, { type: "tool-create_react_canvas" }>` next to `CanvasToolPart` (:159-162). Type flows to the client automatically via `InferUITools`.

### 3. Server wiring — `app/api/chat/route.ts`, `lib/agent.ts`

- `chatRequestSchema` (:72-85): add `canvasEnabled: z.boolean().optional()` (copy `codeExecutionEnabled` pattern).
- Parse `const canvasEnabled = parsedBody.data.canvasEnabled === true` next to :112. **No 503 gate** (no env needed).
- `activeTools`: `if (canvasEnabled) activeTools.push("create_react_canvas")` next to the `executeCode` push (:171-173). When off, tool is absent from `activeTools` exactly like `executeCode` — model cannot call it.
- System prompt: add `SYSTEM_INSTRUCTIONS.canvas` entry (constraints from Decision 3 + "use for UI components, widgets, interactive demos, mini-apps the user should use, not just read; for static diagrams/tables prefer create_canvas in Agent mode") and append conditionally in the `system` array (:287-312) when `canvasEnabled`.
- Agent mode: pass `canvasEnabled` into `createAgentModeAgent` (`lib/agent.ts:48`) and include `create_react_canvas: tools.create_react_canvas` in its tools object (:68-88) only when enabled; add a line to `AGENT_TOOLS_PROMPT` (:41 area). Keep existing `create_canvas` unconditional as today.

### 4. Artifact renderer — `components/parts/react-canvas-part.tsx` (new), `components/chat-message.tsx`

- New `ReactCanvasPart` component (exported alongside existing parts; or extend `agent-tools-part.tsx` — prefer new file to keep the 565-line file manageable):
  - States: `output-error` → error line (reuse pattern from `agent-tools-part.tsx:37-57`); `input-streaming`/`input-available` → running line "Building React canvas" (never render partial code); `output-available` → artifact card.
  - **Compile step (host, trusted):** `const Babel = (await import("@babel/standalone"))` (add `@babel/standalone` to `package.json` dependencies), `Babel.transform(code, { presets: [["typescript", { isTSX: true, allExtensions: true }], "react"], filename: "App.tsx" })`. Rewrite bare imports: replace `from "react"` / `from 'react'` with `from "https://esm.sh/react@19.3.1"` (pin to the app's React version in `package.json`); reject/show error if code imports anything else (system prompt already forbids it — enforcement is a regex check for `from "` specifiers ≠ `react`, rendered as an inline error in the card, not a crash).
  - **Preview document (`srcDoc`):** minimal HTML — `<div id="root">`, Tailwind Play CDN script (`https://cdn.tailwindcss.com`), `<script type="module">` containing transformed code + boot snippet that imports `createRoot` from `https://esm.sh/react-dom@19.3.1/client` and renders `<App/>`; a small `window.onerror` handler that swaps root content to a readable error (parent can't be reached from opaque origin reliably — keep errors inside the frame). Memoize compiled `srcDoc` with `React.useMemo` keyed by `code`.
  - **Card UI:** header (title + description), **Preview / Code tabs** (Code tab reuses `CodeBlock*` from `components/ui/code-block.tsx` with copy button, scrollable `max-h-96`), iframe `h-96 w-full rounded-xl border bg-white` (match existing canvas at `agent-tools-part.tsx:259-264` but with `sandbox="allow-scripts"`), footer buttons: **Full-screen preview** and **Download** dropdown (copy `PresentReportPart` dialog at :503-562: Base UI `Dialog` inset-0, header with title/downloads/close, iframe `flex-1`).
  - **Downloads** (reuse `downloadTextFile`/`slugify` helpers from `agent-tools-part.tsx:274-363`, export or duplicate locally): `.tsx` = raw `code`; `.html` = the standalone `srcDoc` preview document (opens in any browser, no server needed). Filenames slugified from title.
- `components/chat-message.tsx`: add `"tool-create_react_canvas"` to `StepPart` union (:39-61), to the switch (:271 area, render `ReactCanvasPart`), and to `isStepPart` (:334-358).

### 5. Prompt dropdown activation — `components/prompt-form.tsx`, `components/chat.tsx`

- `prompt-form.tsx`: add props `canvasEnabled: boolean`, `onCanvasEnabledChange: (enabled: boolean) => void` (copy `parallelSearchEnabled` props at :263-265); extend `onSubmit` signature (:295-302) with a final `canvasEnabled: boolean` param and pass it in `handleSubmit` (:428-435).
- In the "+" `DropdownMenuContent` (:787-839) add a `DropdownMenuCheckboxItem` after Python execution: label **"Canvas"**, icon a blocks/window glyph (verify export exists in installed `lucide-react`, e.g. `AppWindowIcon`/`LayoutTemplateIcon`, fallback `PaletteIcon`), **no** "Configure key" disabled state (client-side compile needs nothing configured).
- Active chip above textarea next to the Python chip (:733-751): icon + "Canvas active", X button calls `onCanvasEnabledChange(false)`. Optional: placeholder becomes "Describe the React component to build in Canvas…" when enabled (pattern at :753-757).
- `chat.tsx`: add `const [canvasEnabled, setCanvasEnabled] = React.useState(false)` beside :113-116; add `useCanvas = canvasEnabled` param to `sendPrompt` (:178-210) and `canvasEnabled: useCanvas` to the body. **Critical:** add `canvasEnabled` to **every** send site or the tool silently disappears on continuations: `sendMessage` body (:199-207), `respondToGithubApproval` (:147-155), `submitTextQuestionnaire` (:224-231), `regenerate` (:702-709), `addToolOutput` for ask_user (:742-749). Pass props + extend the `onSubmit` adapter (:789-806) into `PromptForm`.
- `app/page.tsx`: no change (no configured-flag needed, unlike parallel/agent).

## Risks / edge cases to handle in implementation

- Babel transform throws on invalid TSX → catch, show error text inside card + keep code visible in Code tab; never throw into `ChatMessage` render.
- Runtime errors inside iframe → in-frame `window.onerror` overlay (Decision 2); host does not crash.
- Model emits non-`react` imports (e.g. `lucide-react`) → import-specifier check renders inline error; system prompt must pre-empt this ("only `react` is importable").
- Code containing `</script>` breaks the srcDoc module script → instruct model in tool description to avoid it; cheap guard: reject with inline error if present.
- Streaming: large `code` strings in tool input stream token-by-token — artifact renders only on `output-available`, so no half-compiled flicker; token cost counts against the new daily budget like any other output.
- Old conversations: existing `tool-create_canvas` (HTML) parts must still render — untouched by this plan; verify with an existing conversation containing one.
- el esm.sh / Tailwind CDN unreachable (offline/dev sandbox) → preview blank; acceptable for v1, note in card footer? No — silent, but manual test must confirm network dependency works in their environment.

## Validation

1. `pnpm typecheck` and `pnpm lint`; then `pnpm build` (also confirm `@babel/standalone` is code-split — initial chat bundle must not grow materially; check build output chunk list).
2. Manual against `pnpm dev`:
   - Canvas **off**: "build a todo app" → normal text/code answer, no artifact, tool unavailable.
   - Canvas **on** (chip visible): "build an interactive todo app with Tailwind" → preview renders, add/complete/delete todos work (proves scripts+hooks run in sandbox), Code tab shows TSX with copy button, Full-screen opens dialog with working app, Download `.tsx` and standalone `.html` both work (open `.html` outside the app).
   - Ask for something the model might import `lucide-react` for → either it inlines SVG or card shows the import error gracefully.
   - Toggle Canvas on, submit, then answer an `ask_user` questionnaire mid-flow → continuation still has Canvas available (validates all send sites).
3. Token limit: sidebar shows `X / 1,000,000` and "tokens remaining today"; a fresh day bucket starts (existing monthly usage ignored); confirm `reserveTokenBudget` rejects only when today's used+reserved would exceed 1M (unit-check by temporary local env/DB row if needed — do not ship test code).
4. Regression: open a pre-existing conversation with an HTML `create_canvas` artifact and a `present_report` — both render unchanged.

## Out of scope

- Multi-file React projects, arbitrary npm imports, server-side compilation/Vercel Sandbox, editing/regenerating artifact versions, persisting the Canvas toggle across reloads, offline preview (CDN dependency).
- The separate cost concern on 1M/day (Decision 1) — user decision, flagged, not re-litigated here.

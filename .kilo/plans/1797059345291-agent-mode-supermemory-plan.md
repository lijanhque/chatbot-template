# Agent Mode (long-running research) — Supermemory only, no Hindsight

## Goal
Add an **Agent mode** toggle in the prompt-input `+` dropdown. When active, the server ignores the client-selected model and forces the default agent model **Meta Muse Ember 1.1** (`openrouter-muse-ember-free`). The Muse agent orchestrates research by delegating to a **Nemotron subagent** (`openrouter-nvidia-nano-free`) that has the search tools. Long-term memory is **Supermemory only** (per-user namespace) — **Hindsight is removed entirely**.

## Current state (partial implementation already in working tree)
Done:
- `lib/models.ts` — `AGENT_MODEL_ID`, `RESEARCH_SUBAGENT_MODEL_ID` constants.
- `lib/vertex.ts` — `isOpenRouterConfigured()` / `isAgentModeConfigured()`.
- `tools/supermemory.ts` — `getSupermemoryTools(userId)` returning only `searchMemories` + `addMemory` (namespace = userId), `isSupermemoryConfigured()`.
- `tools/research.ts` — Nemotron `ToolLoopAgent` subagent (Exa `web_search`, optional Parallel/code/`github_repository`/Supermemory), async-generator `execute` streaming preliminary `UIMessage`s via `readUIMessageStream`/`toUIMessageStream`, `toModelOutput` extracts final text + source URLs, `onUsage` token sink.
- `lib/agent.ts` — Muse `ToolLoopAgent` factory: `isStepCount(50)`, OpenRouter reasoning "medium", `AGENT_MODE_PROMPT` (adapted from the xAI multi-agent prompt, delegation-based), `SUPERMEMORY_PROMPT`.
- `tools/index.ts` — `getTools(modelId, userId, options)` includes `research` + Supermemory (+Hindsight, to be removed); `ResearchToolPart`/`MemoryToolPart` types.
- `app/api/chat/route.ts` (partial) — `agentMode` schema field, forced `AGENT_MODEL_ID`, 503 guard when OpenRouter key missing, `maxDuration = 300`, `AGENT_MAX_OUTPUT_TOKENS = 16384`, `agentUsage` sink passed to `getTools`.

Not done: route agent-stream fork, all UI, Hindsight removal (below).

## Step 1 — Remove Hindsight everywhere
- Delete `tools/hindsight.ts`.
- `tools/index.ts`: remove hindsight import, the five `hindsight_*` fields in `ChatTools`, `...getHindsightTools(userId)` spread in `getTools`, and the five `tool-hindsight_*` variants in `MemoryToolPart` (keep `tool-searchMemories` / `tool-addMemory`).
- `lib/agent.ts`: delete `HINDSIGHT_PROMPT`, the `hindsightConfigured` param, and the hindsight tool-subset spread.
- `tools/research.ts`: remove hindsight import and the `hindsightTools` block in the subagent toolset (subagent keeps Supermemory `searchMemories`/`addMemory`).
- `app/api/chat/route.ts`: remove `HINDSIGHT_PROMPT` import, `isHindsightConfigured` import, and `hindsightConfigured` const.
- Verify: `grep -ri hindsight` over source (excluding `node_modules`/lockfiles) returns nothing. No `HINDSIGHT_*` env vars anywhere.

## Step 2 — Finish the chat route agent fork (`app/api/chat/route.ts`)
- System prompt: when `agentMode`, append `AGENT_MODE_PROMPT` always and `SUPERMEMORY_PROMPT` only if `supermemoryConfigured` (tools must exist before instructions reference them).
- Extract the existing GitHub `toolApproval` object into a shared `ToolApprovalConfiguration<typeof tools>` const used by both branches.
- Agent branch: `createAgentModeAgent({ tools, instructions: system, maxOutputTokens: Math.min(reservation.maxOutputTokens, 8192), selectedPluginIds, supermemoryConfigured, codeExecutionEnabled })`, then `await agent.stream({ messages: modelMessages, abortSignal: req.signal, experimental_transform: smoothStream({ delayInMs: 20, chunking: "word" }), toolApproval, experimental_toolApprovalSecret })`; cast result to `ReturnType<typeof streamText<typeof tools>>` (both are `StreamTextResult`) so existing `toUIMessageStream` reasoning/persistence/billing plumbing is untouched. Normal mode keeps the existing `streamText` call unchanged.
- Billing: in `onEnd`, add `agentUsage.tokens` (subagent Nemotron usage) to `actualTokens` before `settleTokenBudget`. Conversations already store the effective (Muse) model id.
- `maxDuration = 300` stays. Risk: requires Vercel Pro/Fluid limits; note in PR, do not lower silently.

## Step 3 — Prompt dropdown UI (`components/prompt-form.tsx`, `components/model-select.tsx`)
- Add props: `agentModeEnabled`, `agentModeConfigured`, `onAgentModeEnabledChange` (mirror the Parallel/code-execution pattern).
- In the `+` `DropdownMenu`, add an **Agent mode** `DropdownMenuCheckboxItem` (Bot icon) at the top; disabled with right-aligned "Configure key" label when `!agentModeConfigured` (no `OPENROUTER_API_KEY`).
- When active: show a removable chip above the textarea ("Agent mode · Meta Muse", X calls `onAgentModeEnabledChange(false)`), switch placeholder to a research-task prompt, and disable `ModelSelect` (new optional `disabled` + `title` props; title explains Agent mode uses Meta Muse Ember 1.1).
- Extend `onSubmit` with a 6th `agentMode: boolean` argument.

## Step 4 — Wire state (`components/chat.tsx`, `app/page.tsx`)
- `page.tsx`: compute `agentModeConfigured = isAgentModeConfigured()` and pass to `Chat` in both authed/unauthed branches.
- `chat.tsx`: `agentModeEnabled` state; `effectiveModel = agentModeEnabled ? AGENT_MODEL_ID : resolvedModel`. Every request body must send `{ model: effectiveModel, agentMode: agentModeEnabled }`: `sendPrompt`, `submitTextQuestionnaire`, `regenerate`, `addToolOutput` (ask_user continuation), and `addToolApprovalResponse` (GitHub approval continuation) — otherwise mid-conversation continuations silently drop out of Agent mode. Server still forces Muse regardless of client input.
- Pass the new props into `PromptForm`; pass `effectiveModel` as its `model` value so the locked select displays Muse.

## Step 5 — Render agent tool parts (`components/chat-message.tsx`, new part components)
- New `components/parts/research-part.tsx`: render the nested subagent `UIMessage` — collapsed `Trace` showing "Researching…" while `part.preliminary` or input-streaming, nested text/tool lines when complete (generic rendering over `output.parts`; do not reuse ChatUIMessage-typed part components for nested parts).
- New `components/parts/memory-part.tsx`: trace lines for Supermemory only — `searchMemories` → "Searched memory", `addMemory` → "Saved a memory"; error state from `success: false` output / `errorText`.
- `chat-message.tsx`: add `tool-research`, `tool-searchMemories`, `tool-addMemory` to the `StepPart` union, the render switch, and `isStepPart`. No Hindsight cases.

## Step 6 — Config/docs
- `.env.example`: add `SUPERMEMORY_API_KEY=` (already present in local `.env`). No Hindsight variables.
- No DB migration: agent conversations store the Muse model id in the existing `model` columns.

## Decisions (fixed, not open)
- **Supermemory only, Agent mode only.** Normal chat toolset/activeTools unchanged (Supermemory/`research` tools exist in the superset solely so `validateUIMessages` accepts stored agent-mode messages on reopen). Per-user isolation via Supermemory `namespace: userId`. Tool-based memory (no auto-recall injection wrapper): instructions tell the agents to search before researching and save durable facts.
- **Models:** main agent forced to Muse (`AGENT_MODEL_ID`) server-side; research subagent fixed to Nemotron (`RESEARCH_SUBAGENT_MODEL_ID`, 25 steps). Main agent: 50 steps. Model select locked in UI as a UX hint, enforcement is server-side.
- **Billing:** subagent tokens counted via the `onAgentUsage` sink and settled together with main-agent usage.

## Validation
- `pnpm typecheck && pnpm lint && pnpm build` — all clean.
- `grep -ri hindsight` (source only) — empty.
- Manual smoke: (1) Agent mode toggle appears in `+` menu, chip shows, model select locked to Muse; (2) a research prompt streams nested subagent activity in the Trace, then a structured answer with Sources; (3) memory tool lines render; (4) toggling Agent mode off restores the previously selected model; (5) normal chat unchanged; (6) reopening an agent-mode conversation from the sidebar loads correctly; (7) with `OPENROUTER_API_KEY` unset, Agent mode is disabled in the menu and the API returns 503.

## Out of scope
- Hindsight in any form. X/Twitter search (was xAI-specific in the reference prompt).
- Persisting the Agent-mode toggle per conversation (it is per-send state, like Parallel search today).

## Addendum (implemented scope changes)
- **Hindsight removed entirely** (`tools/hindsight.ts` deleted, all imports/types/env references gone). Memory = Supermemory only (`searchMemories`/`addMemory`, per-user namespace), Agent mode only.
- **GitHub tools excluded from Agent mode**: main agent subset has no GitHub tools; subagent has no `github_repository`. Normal chat GitHub plugins unchanged. No `toolApproval` needed in the agent branch (constructor-only setting; normal branch keeps the shared approval config).
- **Direct web search**: main Muse agent also gets Exa `web_search` for quick lookups/verification, on top of delegating heavy research to the Nemotron subagent.
- **Custom Agent-mode tools added**: `extract_document` (URL → readable text, SSRF-guarded, also given to the subagent), `generate_file` (Markdown/text/JSON/CSV/HTML → Vercel Blob download card, private-store aware via `/api/files` proxy), `create_canvas` (self-contained HTML artifact rendered as sandboxed iframe preview, scripts disabled), `present_report` (structured report card: summary, confidence, sections, sources). Code execution (`executeCode`) is included in Agent mode whenever `VERCEL_OIDC_TOKEN` is configured.
- Status: implemented; `pnpm typecheck` and `pnpm build` pass, dev-server smoke (home 200, `/api/chat` 401 unauthenticated) passes. `pnpm lint` shows only the two pre-existing findings on HEAD (`setHasMounted` effect in `chat.tsx`, unused `modelId` in `tools/web_search.ts`).
- **Subagent model/search update**: Nemotron (OpenRouter) replaced with Groq GPT-OSS 120B (`groq-gpt-oss-120b`, Groq reasoning options matching normal chat) because Nemotron was not returning responses. All Agent-mode search now uses Parallel (`parallel_search`/`parallel_extract` from `lib/parallel.ts`) — subagent always when `PARALLEL_API_KEY` is set, main Muse agent directly when configured. Exa `web_search` removed from the agent path (normal chat unchanged).
- **Report preview/downloads**: `present_report` card gained a full-screen canvas preview (Base UI dialog, scrollable document view with sources) and a Download menu generating Markdown, standalone HTML, and JSON files client-side from the report payload (slugified filename). Canvas artifacts (`create_canvas`) keep their inline sandboxed preview.

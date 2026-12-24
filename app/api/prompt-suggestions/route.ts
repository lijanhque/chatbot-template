import { z } from "zod"

import {
  releaseTokenBudget,
  reserveTokenBudget,
  settleTokenBudget,
  getAccountPlan,
} from "@/lib/account"
import { getRecentUserPrompts } from "@/lib/chat-store"
import {
  generatePersonalizedPromptSuggestions,
  type PromptSuggestionContext,
} from "@/lib/prompt-suggestion-generator"
import { getProject } from "@/lib/projects"
import { getSession } from "@/lib/session"
import { PLAN_CONFIG } from "@/lib/plans"
import { checkUserRateLimit, rateLimitResponse } from "@/lib/rate-limit"
import { readJsonBody } from "@/lib/read-json-body"
import { pluginIds } from "@/tools"

const requestSchema = z.object({
  projectId: z.string().uuid().optional(),
  agentMode: z.boolean().default(false),
  pluginIds: z.array(z.enum(pluginIds)).max(pluginIds.length).default([]),
  parallelSearchEnabled: z.boolean().default(false),
  webSearchEnabled: z.boolean().default(false),
  codeExecutionEnabled: z.boolean().default(false),
  canvasEnabled: z.boolean().default(false),
})

const MAX_PROMPT_SUGGESTION_OUTPUT_TOKENS = 600
const ESTIMATED_PROMPT_SUGGESTION_INPUT_TOKENS = 3_000

export async function POST(request: Request) {
  const session = await getSession(request.headers)
  if (!session) {
    return Response.json({ error: "Authentication required." }, { status: 401 })
  }

  const plan = await getAccountPlan(session.user.id)
  const rateLimit = rateLimitResponse(
    await checkUserRateLimit(session.user.id, plan, "suggestions")
  )
  if (rateLimit) return rateLimit

  const body = await readJsonBody(request, 16_384)
  if (!body.ok) {
    return Response.json(
      {
        error:
          body.reason === "too-large"
            ? "Prompt suggestion request is too large."
            : "Invalid JSON body.",
      },
      { status: body.reason === "too-large" ? 413 : 400 }
    )
  }

  const parsed = requestSchema.safeParse(body.value)
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid prompt suggestion request." },
      { status: 400 }
    )
  }

  const { projectId, pluginIds: selectedPluginIds } = parsed.data
  if (
    (parsed.data.agentMode && !PLAN_CONFIG[plan].features.agentMode) ||
    (selectedPluginIds.length > 0 && !PLAN_CONFIG[plan].features.plugins)
  ) {
    return Response.json(
      { error: "Agent mode and plugins require a Pro or Max subscription." },
      { status: 403 }
    )
  }
  const project = projectId
    ? await getProject(session.user.id, projectId)
    : null
  if (projectId && !project) {
    return Response.json({ error: "Project not found." }, { status: 404 })
  }
  if (
    project &&
    selectedPluginIds.some((pluginId) => !project.pluginIds.includes(pluginId))
  ) {
    return Response.json(
      { error: "A selected integration is not enabled for this project." },
      { status: 403 }
    )
  }

  const {
    agentMode,
    parallelSearchEnabled,
    webSearchEnabled,
    codeExecutionEnabled,
    canvasEnabled,
  } = parsed.data
  const enabledTools = [
    ...selectedPluginIds,
    ...(parallelSearchEnabled ? ["Parallel web search"] : []),
    ...(webSearchEnabled ? ["Web search"] : []),
    ...(codeExecutionEnabled ? ["Python code execution"] : []),
    ...(canvasEnabled ? ["Canvas creation"] : []),
  ]
  const context: PromptSuggestionContext = {
    mode: agentMode ? "agent" : enabledTools.length ? "tool-assisted" : "basic",
    enabledTools,
    recentPrompts: await getRecentUserPrompts(
      session.user.id,
      projectId ?? null
    ),
  }
  const reservation = await reserveTokenBudget(
    session.user.id,
    plan,
    ESTIMATED_PROMPT_SUGGESTION_INPUT_TOKENS,
    MAX_PROMPT_SUGGESTION_OUTPUT_TOKENS
  )
  if (!reservation) {
    return Response.json(
      { error: "The daily token budget has been reached." },
      { status: 429 }
    )
  }

  let generated: Awaited<
    ReturnType<typeof generatePersonalizedPromptSuggestions>
  >
  try {
    generated = await generatePersonalizedPromptSuggestions(
      context,
      request.signal
    )
  } catch (error) {
    await releaseTokenBudget(
      session.user.id,
      reservation.periodStart,
      reservation.reservedTokens
    )
    if (request.signal.aborted) return new Response(null, { status: 204 })
    console.error("Unable to generate personalized prompt suggestions.", error)
    return Response.json(
      { error: "Unable to generate personalized prompt suggestions." },
      { status: 502 }
    )
  }

  await settleTokenBudget(
    session.user.id,
    reservation.periodStart,
    reservation.reservedTokens,
    generated.tokensUsed
  )

  return Response.json({ suggestions: generated.suggestions })
}

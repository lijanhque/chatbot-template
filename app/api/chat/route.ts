import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  validateUIMessages,
} from "ai"
import { z } from "zod"

import { DEFAULT_MODEL, isModelAllowed } from "@/lib/models"
import { getTools, type ChatUIMessage } from "@/tools"
import { google } from "@ai-sdk/google"
import {
  ensureAccountRecords,
  releaseTokenBudget,
  reserveTokenBudget,
  settleTokenBudget,
} from "@/lib/account"
import {
  createConversation,
  saveConversationMessages,
} from "@/lib/chat-store"
import { getSession } from "@/lib/session"

export const maxDuration = 30

const MAX_OUTPUT_TOKENS = 8192
const MAX_MESSAGES = 200
const MAX_PROMPT_CHARACTERS = 100_000
const chatRequestSchema = z.object({
  conversationId: z.string().uuid(),
  model: z.string().optional(),
  askUserFirst: z.boolean().optional(),
  messages: z.array(z.unknown()).min(1).max(MAX_MESSAGES),
})

export async function POST(req: Request) {
  const session = await getSession(req.headers)
  if (!session) {
    return Response.json({ error: "Authentication required." }, { status: 401 })
  }

  let rawBody: unknown
  try {
    rawBody = await req.json()
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 })
  }

  const parsedBody = chatRequestSchema.safeParse(rawBody)
  if (!parsedBody.success) {
    return Response.json({ error: "Invalid chat request." }, { status: 400 })
  }

  const { conversationId, messages: incomingMessages } = parsedBody.data
  const modelId = parsedBody.data.model ?? DEFAULT_MODEL
  const askUserFirst = parsedBody.data.askUserFirst === true

  if (!isModelAllowed(modelId)) {
    return Response.json(
      { error: `Model ${modelId} is not available.` },
      { status: 400 }
    )
  }

  const tools = getTools(modelId)

  let messages: ChatUIMessage[]
  try {
    const validated = await validateUIMessages<ChatUIMessage>({
      messages: incomingMessages,
      tools: tools as Parameters<typeof validateUIMessages>[0]["tools"],
    })
    messages = validated
  } catch {
    return Response.json({ error: "Invalid messages." }, { status: 400 })
  }

  if (
    messages.some(
      (message) => message.role !== "user" && message.role !== "assistant"
    )
  ) {
    return Response.json({ error: "Invalid message roles." }, { status: 400 })
  }

  if (
    messages.some((message) =>
      message.parts.some(
        (part) => part.type === "file" && !isOwnedBlobUrl(part.url, session.user.id)
      )
    )
  ) {
    return Response.json(
      { error: "Attachments must be uploaded to your account first." },
      { status: 400 }
    )
  }

  const promptCharacters = JSON.stringify(messages).length
  if (promptCharacters > MAX_PROMPT_CHARACTERS) {
    return Response.json(
      { error: "The conversation is too large to send." },
      { status: 413 }
    )
  }

  await ensureAccountRecords(session.user.id)

  const estimatedInputTokens = Math.max(1, Math.ceil(promptCharacters / 4))
  const reservation = await reserveTokenBudget(
    session.user.id,
    estimatedInputTokens,
    MAX_OUTPUT_TOKENS
  )

  if (!reservation) {
    return Response.json(
      { error: "The monthly free-token limit has been reached." },
      { status: 429 }
    )
  }

  let conversationResult: Awaited<ReturnType<typeof createConversation>>
  try {
    conversationResult = await createConversation(
      session.user.id,
      conversationId,
      modelId,
      messages
    )
  } catch (error) {
    await releaseTokenBudget(
      session.user.id,
      reservation.periodStart,
      reservation.reservedTokens
    )
    throw error
  }

  if (conversationResult !== "created" && conversationResult !== "existing") {
    await releaseTokenBudget(
      session.user.id,
      reservation.periodStart,
      reservation.reservedTokens
    )
    return conversationResult === "daily-limit"
      ? Response.json(
          { error: "The daily new-conversation limit has been reached." },
          { status: 429 }
        )
      : Response.json({ error: "Conversation not found." }, { status: 404 })
  }

  let modelMessages
  try {
    modelMessages = await convertToModelMessages(messages)
  } catch {
    await releaseTokenBudget(
      session.user.id,
      reservation.periodStart,
      reservation.reservedTokens
    )
    return Response.json({ error: "Invalid messages." }, { status: 400 })
  }

  let result: ReturnType<typeof streamText<typeof tools>>
  try {
    result = streamText({
      model: google(modelId),
      messages: modelMessages,
      system: [
        "You are Vertix, a helpful AI assistant.",
        "When a request involves planning, recommendations, or a personalized decision and important details are missing, use the ask_user tool to collect them before giving the answer. Do not replace the questionnaire with questions in plain text.",
        "Ask only the necessary concise questions, with three useful choices per question and support for a custom answer. After the user answers, continue with the requested help.",
      ].join("\n"),
      tools,
      toolChoice: askUserFirst
        ? { type: "tool", toolName: "ask_user" }
        : "auto",
      stopWhen: isStepCount(5),
      maxOutputTokens: reservation.maxOutputTokens,
      abortSignal: req.signal,
    })
  } catch (error) {
    await releaseTokenBudget(
      session.user.id,
      reservation.periodStart,
      reservation.reservedTokens
    )
    throw error
  }

  // A reply after ask_user continues the last message, so count its parts.
  const lastMessage = messages.at(-1)
  let reasoningCount =
    lastMessage?.role === "assistant"
      ? lastMessage.parts.filter((part) => part.type === "reasoning").length
      : 0
  const reasoningStarts = new Map<string, { index: number; time: number }>()

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      originalMessages: messages,
      sendSources: true,
      // The AI SDK does not time reasoning, so time each block here.
      messageMetadata: ({ part }) => {
        if (part.type === "reasoning-start") {
          reasoningStarts.set(part.id, {
            index: reasoningCount++,
            time: Date.now(),
          })
        }

        const start =
          part.type === "reasoning-end"
            ? reasoningStarts.get(part.id)
            : undefined

        if (!start) {
          return undefined
        }

        return {
          reasoningDurations: { [start.index]: Date.now() - start.time },
        }
      },
      onEnd: async ({ messages: completedMessages }) => {
        let actualTokens: number | undefined
        try {
          const usage = await result.totalUsage
          actualTokens =
            usage.totalTokens ??
            (usage.inputTokens ?? 0) + (usage.outputTokens ?? 0)
          await saveConversationMessages(
            session.user.id,
            conversationId,
            modelId,
            completedMessages
          )
        } finally {
          if (actualTokens === undefined) {
            await releaseTokenBudget(
              session.user.id,
              reservation.periodStart,
              reservation.reservedTokens
            )
          } else {
            await settleTokenBudget(
              session.user.id,
              reservation.periodStart,
              reservation.reservedTokens,
              actualTokens
            )
          }
        }
      },
      onError: () => "Something went wrong. Please try again.",
    }),
  })
}

function isOwnedBlobUrl(url: string, userId: string) {
  try {
    const parsedUrl = new URL(url)
    return (
      parsedUrl.protocol === "https:" &&
      parsedUrl.hostname.endsWith(".public.blob.vercel-storage.com") &&
      parsedUrl.pathname.startsWith(`/${userId}/`)
    )
  } catch {
    return false
  }
}

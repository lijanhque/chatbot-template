import "server-only"

import { and, asc, desc, eq, isNull, notInArray, sql } from "drizzle-orm"

import { db } from "@/db"
import {
  conversations,
  messages as chatMessages,
  projects,
  rateLimits,
} from "@/db/schema"
import { FREE_TIER, getUtcDayStart } from "@/lib/account"
import { type ChatUIMessage } from "@/tools"

export type ConversationSummary = {
  id: string
  title: string
  updatedAt: string
}

export async function listConversations(
  userId: string
): Promise<ConversationSummary[]> {
  const rows = await db
    .select({
      id: conversations.id,
      title: conversations.title,
      updatedAt: conversations.updatedAt,
    })
    .from(conversations)
    .where(
      and(eq(conversations.userId, userId), isNull(conversations.projectId))
    )
    .orderBy(desc(conversations.updatedAt))
    .limit(100)

  return rows.map((row) => ({ ...row, updatedAt: row.updatedAt.toISOString() }))
}

export async function listProjectConversations(
  userId: string,
  projectId: string
): Promise<ConversationSummary[]> {
  const rows = await db
    .select({
      id: conversations.id,
      title: conversations.title,
      updatedAt: conversations.updatedAt,
    })
    .from(conversations)
    .where(
      and(
        eq(conversations.userId, userId),
        eq(conversations.projectId, projectId)
      )
    )
    .orderBy(desc(conversations.updatedAt))
    .limit(100)

  return rows.map((row) => ({ ...row, updatedAt: row.updatedAt.toISOString() }))
}

export async function loadConversation(
  userId: string,
  conversationId: string,
  projectId: string | null = null
): Promise<ChatUIMessage[] | null> {
  const projectScope = projectId
    ? eq(conversations.projectId, projectId)
    : isNull(conversations.projectId)
  const rows = await db
    .select({
      id: chatMessages.id,
      position: chatMessages.position,
      role: chatMessages.role,
      parts: chatMessages.parts,
      metadata: chatMessages.metadata,
    })
    .from(chatMessages)
    .innerJoin(
      conversations,
      eq(chatMessages.conversationId, conversations.id)
    )
    .where(
      and(
        eq(conversations.id, conversationId),
        eq(conversations.userId, userId),
        projectScope
      )
    )
    .orderBy(asc(chatMessages.position))

  const [conversation] = await db
    .select({ id: conversations.id })
    .from(conversations)
    .where(
      and(
        eq(conversations.id, conversationId),
        eq(conversations.userId, userId),
        projectScope
      )
    )
    .limit(1)

  if (!conversation) return null

  return rows.map((row) => {
    if (row.role !== "user" && row.role !== "assistant") {
      throw new Error(`Unexpected stored chat role: ${row.role}`)
    }

    return {
      id: row.id,
      role: row.role,
      parts: row.parts,
      ...(row.metadata ? { metadata: row.metadata } : {}),
    }
  })
}

export async function createConversation(
  userId: string,
  conversationId: string,
  model: string,
  firstMessages: ChatUIMessage[],
  projectId: string | null = null
): Promise<"created" | "existing" | "daily-limit" | "forbidden"> {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ userId: conversations.userId, projectId: conversations.projectId })
      .from(conversations)
      .where(eq(conversations.id, conversationId))
      .limit(1)

    if (existing) {
      return existing.userId === userId && existing.projectId === projectId
        ? "existing"
        : "forbidden"
    }

    if (projectId) {
      const [project] = await tx
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
        .limit(1)
      if (!project) return "forbidden"
    }

    const windowStart = getUtcDayStart()
    const [counter] = await tx
      .insert(rateLimits)
      .values({
        userId,
        bucket: "new_conversation",
        windowStart,
        count: 1,
      })
      .onConflictDoUpdate({
        target: [rateLimits.userId, rateLimits.bucket, rateLimits.windowStart],
        set: {
          count: sql`${rateLimits.count} + 1`,
          updatedAt: new Date(),
        },
        setWhere: sql`${rateLimits.count} < ${FREE_TIER.dailyConversationLimit}`,
      })
      .returning({ count: rateLimits.count })

    if (!counter) return "daily-limit"

    const [created] = await tx
      .insert(conversations)
      .values({
        id: conversationId,
        userId,
        projectId,
        model,
        title: getConversationTitle(firstMessages),
      })
      .onConflictDoNothing()
      .returning({ id: conversations.id })

    if (created) return "created"

    await tx
      .update(rateLimits)
      .set({ count: sql`greatest(${rateLimits.count} - 1, 0)` })
      .where(
        and(
          eq(rateLimits.userId, userId),
          eq(rateLimits.bucket, "new_conversation"),
          eq(rateLimits.windowStart, windowStart)
        )
      )

    const [owner] = await tx
      .select({ userId: conversations.userId, projectId: conversations.projectId })
      .from(conversations)
      .where(eq(conversations.id, conversationId))
      .limit(1)

    return owner?.userId === userId && owner.projectId === projectId
      ? "existing"
      : "forbidden"
  })
}

export async function saveConversationMessages(
  userId: string,
  conversationId: string,
  model: string,
  savedMessages: ChatUIMessage[]
) {
  const messagesById = new Map<string, ChatUIMessage>()
  for (const message of savedMessages) {
    messagesById.delete(message.id)
    messagesById.set(message.id, message)
  }
  const messagesToSave = [...messagesById.values()]

  await db.transaction(async (tx) => {
    const [conversation] = await tx
      .select({ id: conversations.id })
      .from(conversations)
      .where(
        and(
          eq(conversations.id, conversationId),
          eq(conversations.userId, userId)
        )
      )
      .limit(1)

    if (!conversation) {
      throw new Error("Conversation was not found for the signed-in user.")
    }

    if (messagesToSave.length > 0) {
      const savedMessageIds = messagesToSave.map((message) => message.id)
      await tx
        .delete(chatMessages)
        .where(
          and(
            eq(chatMessages.conversationId, conversationId),
            notInArray(chatMessages.id, savedMessageIds)
          )
        )

      await tx
        .insert(chatMessages)
        .values(
          messagesToSave.map((message, position) => ({
            conversationId,
            id: message.id,
            position,
            role: message.role,
            parts: message.parts,
            metadata: message.metadata ?? null,
            model,
          }))
        )
        .onConflictDoUpdate({
          target: [chatMessages.conversationId, chatMessages.id],
          set: {
            position: sql`excluded.position`,
            role: sql`excluded.role`,
            parts: sql`excluded.parts`,
            metadata: sql`excluded.metadata`,
            model,
          },
        })
    } else {
      await tx
        .delete(chatMessages)
        .where(eq(chatMessages.conversationId, conversationId))
    }

    await tx
      .update(conversations)
      .set({
        title: getConversationTitle(messagesToSave),
        model,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(conversations.id, conversationId),
          eq(conversations.userId, userId)
        )
      )
  })
}

function getConversationTitle(messages: ChatUIMessage[]) {
  const firstUserMessage = messages.find((message) => message.role === "user")
  const text = firstUserMessage?.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("")
    .trim()
  const filename = firstUserMessage?.parts.find(
    (part) => part.type === "file"
  )?.filename

  return (text || filename || "New conversation").slice(0, 120)
}

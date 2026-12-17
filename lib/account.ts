import "server-only"

import { and, eq, sql } from "drizzle-orm"

import { db } from "@/db"
import {
  profiles,
  rateLimits,
  subscriptions,
  tokenUsage,
} from "@/db/schema"

export const FREE_TIER = {
  plan: "free",
  dailyTokenLimit: 20_000_000,
  dailyConversationLimit: 1_000,
} as const

export function getUtcDayStart(date = new Date()) {
  return date.toISOString().slice(0, 10)
}

export function getUtcMonthStart(date = new Date()) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-01`
}

export function getUtcNextMonthStart(date = new Date()) {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)
  )
}

export async function ensureAccountRecords(userId: string) {
  const now = new Date()
  await db.transaction(async (tx) => {
    await tx.insert(profiles).values({ userId }).onConflictDoNothing()
    await tx
      .insert(subscriptions)
      .values({
        userId,
        plan: FREE_TIER.plan,
        status: "active",
        provider: "internal",
        currentPeriodStart: new Date(`${getUtcMonthStart(now)}T00:00:00.000Z`),
        currentPeriodEnd: getUtcNextMonthStart(now),
      })
      .onConflictDoNothing()
  })
}

export async function getAccountUsage(userId: string) {
  // Token usage is bucketed by UTC day (periodStart = YYYY-MM-DD) in the
  // same token_usage table; legacy monthly rows (YYYY-MM-01) are ignored.
  const periodStart = getUtcDayStart()
  const dayStart = periodStart
  const [usage, dailyConversations] = await Promise.all([
    db
      .select({ tokensUsed: tokenUsage.tokensUsed })
      .from(tokenUsage)
      .where(
        and(
          eq(tokenUsage.userId, userId),
          eq(tokenUsage.periodStart, periodStart)
        )
      )
      .limit(1),
    db
      .select({ count: rateLimits.count })
      .from(rateLimits)
      .where(
        and(
          eq(rateLimits.userId, userId),
          eq(rateLimits.bucket, "new_conversation"),
          eq(rateLimits.windowStart, dayStart)
        )
      )
      .limit(1),
  ])

  return {
    tokensUsed: usage[0]?.tokensUsed ?? 0,
    dailyTokenLimit: FREE_TIER.dailyTokenLimit,
    conversationsStartedToday: dailyConversations[0]?.count ?? 0,
    dailyConversationLimit: FREE_TIER.dailyConversationLimit,
  }
}

export async function reserveTokenBudget(
  userId: string,
  estimatedInputTokens: number,
  maxOutputTokens: number
) {
  const periodStart = getUtcDayStart()
  const currentUsage = await db
    .select({
      tokensUsed: tokenUsage.tokensUsed,
      reservedTokens: tokenUsage.reservedTokens,
    })
    .from(tokenUsage)
    .where(
      and(
        eq(tokenUsage.userId, userId),
        eq(tokenUsage.periodStart, periodStart)
      )
    )
    .limit(1)

  const used = currentUsage[0]?.tokensUsed ?? 0
  const reserved = currentUsage[0]?.reservedTokens ?? 0
  const remaining = FREE_TIER.dailyTokenLimit - used - reserved
  const outputBudget = Math.min(maxOutputTokens, remaining - estimatedInputTokens)

  if (outputBudget < 1) return null

  const reservation = estimatedInputTokens + outputBudget
  const reservedRow = await db
    .insert(tokenUsage)
    .values({
      userId,
      periodStart,
      reservedTokens: reservation,
    })
    .onConflictDoUpdate({
      target: [tokenUsage.userId, tokenUsage.periodStart],
      set: {
        reservedTokens: sql`${tokenUsage.reservedTokens} + ${reservation}`,
        updatedAt: new Date(),
      },
      setWhere: sql`${tokenUsage.tokensUsed} + ${tokenUsage.reservedTokens} + ${reservation} <= ${FREE_TIER.dailyTokenLimit}`,
    })
    .returning({ userId: tokenUsage.userId })

  return reservedRow.length > 0
    ? { periodStart, reservedTokens: reservation, maxOutputTokens: outputBudget }
    : null
}

export async function settleTokenBudget(
  userId: string,
  periodStart: string,
  reservedTokens: number,
  actualTokens: number
) {
  await db
    .update(tokenUsage)
    .set({
      tokensUsed: sql`${tokenUsage.tokensUsed} + ${actualTokens}`,
      reservedTokens: sql`greatest(${tokenUsage.reservedTokens} - ${reservedTokens}, 0)`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(tokenUsage.userId, userId),
        eq(tokenUsage.periodStart, periodStart)
      )
    )
}

export async function releaseTokenBudget(
  userId: string,
  periodStart: string,
  reservedTokens: number
) {
  await db
    .update(tokenUsage)
    .set({
      reservedTokens: sql`greatest(${tokenUsage.reservedTokens} - ${reservedTokens}, 0)`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(tokenUsage.userId, userId),
        eq(tokenUsage.periodStart, periodStart)
      )
    )
}

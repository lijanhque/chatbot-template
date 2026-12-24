import "server-only"

import { and, desc, eq, inArray, sql } from "drizzle-orm"

import { db } from "@/db"
import { profiles, rateLimits, subscriptions, tokenUsage } from "@/db/schema"
import {
  getTokenOutputBudget,
  PLAN_CONFIG,
  resolveCurrentPlan,
  type PlanId,
} from "@/lib/plans"

export function getUtcDayStart(date = new Date()) {
  return date.toISOString().slice(0, 10)
}

export function getUtcMonthStart(date = new Date()) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-01`
}

export function getUtcNextMonthStart(date = new Date()) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1))
}

export async function ensureAccountRecords(userId: string) {
  const now = new Date()
  await db.transaction(async (tx) => {
    await tx.insert(profiles).values({ userId }).onConflictDoNothing()
    await tx
      .insert(subscriptions)
      .values({
        userId,
        plan: "free",
        status: "active",
        provider: "internal",
        currentPeriodStart: new Date(`${getUtcMonthStart(now)}T00:00:00.000Z`),
        currentPeriodEnd: getUtcNextMonthStart(now),
      })
      .onConflictDoNothing()
  })
}

export async function getAccountPlan(userId: string): Promise<PlanId> {
  const [subscription] = await db
    .select({
      plan: subscriptions.plan,
      provider: subscriptions.provider,
      status: subscriptions.status,
      currentPeriodEnd: subscriptions.currentPeriodEnd,
    })
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.userId, userId),
        eq(subscriptions.provider, "stripe"),
        eq(subscriptions.status, "active")
      )
    )
    .orderBy(desc(subscriptions.updatedAt))
    .limit(1)

  return resolveCurrentPlan(subscription)
}

export async function getStripeCustomerId(userId: string) {
  const [subscription] = await db
    .select({ customerId: subscriptions.providerCustomerId })
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.userId, userId),
        eq(subscriptions.provider, "stripe"),
        sql`${subscriptions.providerCustomerId} is not null`
      )
    )
    .orderBy(desc(subscriptions.updatedAt))
    .limit(1)

  return subscription?.customerId ?? null
}

export async function hasManageableStripeSubscription(userId: string) {
  const [subscription] = await db
    .select({ id: subscriptions.id })
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.userId, userId),
        eq(subscriptions.provider, "stripe"),
        inArray(subscriptions.status, [
          "active",
          "trialing",
          "past_due",
          "unpaid",
          "incomplete",
        ])
      )
    )
    .limit(1)

  return Boolean(subscription)
}

export async function getAccountUsage(userId: string) {
  // Token usage is bucketed by UTC day (periodStart = YYYY-MM-DD) in the
  // same token_usage table; legacy monthly rows (YYYY-MM-01) are ignored.
  const periodStart = getUtcDayStart()
  const dayStart = periodStart
  const [plan, usage, dailyConversations, customerId] = await Promise.all([
    getAccountPlan(userId),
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
    getStripeCustomerId(userId),
  ])
  const planConfig = PLAN_CONFIG[plan]

  return {
    plan,
    planName: planConfig.name,
    canManageBilling: Boolean(customerId),
    tokensUsed: usage[0]?.tokensUsed ?? 0,
    dailyTokenLimit: planConfig.dailyTokenLimit,
    conversationsStartedToday: dailyConversations[0]?.count ?? 0,
    dailyConversationLimit: planConfig.dailyConversationLimit,
  }
}

export async function reserveTokenBudget(
  userId: string,
  plan: PlanId,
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
  const dailyTokenLimit = PLAN_CONFIG[plan].dailyTokenLimit
  const outputBudget = getTokenOutputBudget(
    used,
    reserved,
    dailyTokenLimit,
    estimatedInputTokens,
    maxOutputTokens
  )

  if (outputBudget === null) return null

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
      setWhere: sql`${tokenUsage.tokensUsed} + ${tokenUsage.reservedTokens} + ${reservation} <= ${dailyTokenLimit}`,
    })
    .returning({ userId: tokenUsage.userId })

  return reservedRow.length > 0
    ? {
        periodStart,
        reservedTokens: reservation,
        maxOutputTokens: outputBudget,
      }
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

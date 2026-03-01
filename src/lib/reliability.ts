import prisma from "@/lib/prisma";
import { PlanTier, ReliabilityBadge } from "@prisma/client";

/**
 * Reliability event types and their score deltas.
 */
const EVENT_DELTAS: Record<string, number> = {
  ATTENDED: 3,
  CANCELED_EARLY: 0,
  CANCELED_LATE: -10,
  NO_SHOW: -20,
};

/**
 * Cancellation quotas per plan tier (per month).
 */
const CANCEL_QUOTAS: Record<PlanTier, number> = {
  FREE: 3,
  PRO: 8,
  MAX: Infinity,
};

/**
 * Determine the reliability badge based on the score.
 */
function scoreToBadge(score: number): ReliabilityBadge {
  if (score >= 70) return "GREEN";
  if (score >= 40) return "YELLOW";
  return "RED";
}

/**
 * Clamp a score to the 0-100 range.
 */
function clampScore(score: number): number {
  return Math.max(0, Math.min(100, score));
}

/**
 * Update a user's reliability score based on a session event.
 * Creates a log entry and updates the user's score and badge.
 */
export async function updateReliability(
  userId: string,
  event: string,
  sessionId?: string
): Promise<{ newScore: number; badge: ReliabilityBadge }> {
  const delta = EVENT_DELTAS[event];
  if (delta === undefined) {
    throw new Error(`Unknown reliability event: ${event}`);
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { reliabilityScore: true },
  });

  if (!user) {
    throw new Error(`User not found: ${userId}`);
  }

  const newScore = clampScore(user.reliabilityScore + delta);
  const badge = scoreToBadge(newScore);

  // Update user and create log in a transaction
  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: {
        reliabilityScore: newScore,
        reliabilityBadge: badge,
      },
    }),
    prisma.reliabilityLog.create({
      data: {
        userId,
        sessionId: sessionId ?? null,
        event,
        delta,
        newScore,
      },
    }),
  ]);

  return { newScore, badge };
}

/**
 * Get the cancellation quota for a user's plan tier.
 * If the month has rolled over, resets the count first.
 */
export async function getCancelQuota(
  userId: string
): Promise<{ max: number; used: number; remaining: number }> {
  // Ensure monthly reset is applied first
  await resetMonthlyCancelsIfNeeded(userId);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { planTier: true, cancelsThisMonth: true },
  });

  if (!user) {
    throw new Error(`User not found: ${userId}`);
  }

  const max = CANCEL_QUOTAS[user.planTier];
  const used = user.cancelsThisMonth;
  const remaining = max === Infinity ? Infinity : Math.max(0, max - used);

  return { max, used, remaining };
}

/**
 * Reset the monthly cancellation counter if the reset date is in a past month.
 */
export async function resetMonthlyCancelsIfNeeded(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { cancelsResetAt: true },
  });

  if (!user) return;

  const now = new Date();
  const resetAt = new Date(user.cancelsResetAt);

  // Check if we're in a different month/year than the last reset
  if (
    now.getFullYear() > resetAt.getFullYear() ||
    (now.getFullYear() === resetAt.getFullYear() &&
      now.getMonth() > resetAt.getMonth())
  ) {
    await prisma.user.update({
      where: { id: userId },
      data: {
        cancelsThisMonth: 0,
        cancelsResetAt: now,
      },
    });
  }
}

/**
 * Increment the user's monthly cancellation counter.
 */
export async function incrementCancelCount(userId: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: {
      cancelsThisMonth: { increment: 1 },
    },
  });
}

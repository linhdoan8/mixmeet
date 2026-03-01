import prisma from "@/lib/prisma";
import {
  type Prisma,
  SessionState,
  ParticipantStatus,
  NotificationType,
} from "@prisma/client";

// ---------------------------------------------------------------------------
// Human-readable status
// ---------------------------------------------------------------------------

export interface SessionStatusInfo {
  label: string;
  description: string;
  canJoin: boolean;
  canLeave: boolean;
}

/**
 * Return a human-readable status summary for a session.
 */
export function getSessionStatus(
  session: { state: SessionState; scheduledAt: Date; minParticipants: number; maxParticipants: number },
  participantCount: number
): SessionStatusInfo {
  switch (session.state) {
    case SessionState.FORMING:
      return {
        label: "Forming",
        description: `${participantCount}/${session.minParticipants} needed to confirm`,
        canJoin: participantCount < session.maxParticipants,
        canLeave: true,
      };
    case SessionState.CONFIRMED:
      return {
        label: "Confirmed",
        description: `${participantCount}/${session.maxParticipants} participants`,
        canJoin: participantCount < session.maxParticipants,
        canLeave: true,
      };
    case SessionState.LOCKED:
      return {
        label: "Locked",
        description: `Session locked. Starts ${session.scheduledAt.toLocaleString()}`,
        canJoin: false,
        canLeave: false,
      };
    case SessionState.COMPLETED:
      return {
        label: "Completed",
        description: "This session has ended",
        canJoin: false,
        canLeave: false,
      };
    case SessionState.CANCELED:
      return {
        label: "Canceled",
        description: "This session was canceled",
        canJoin: false,
        canLeave: false,
      };
    default:
      return {
        label: "Unknown",
        description: "Unknown state",
        canJoin: false,
        canLeave: false,
      };
  }
}

// ---------------------------------------------------------------------------
// Check if removing a user drops below minimum
// ---------------------------------------------------------------------------

/**
 * Returns true if the user is the last participant keeping the session
 * at or above the minimum threshold. Useful for warning the user before
 * they leave.
 */
export async function isLastAboveMin(
  sessionId: string,
  userId: string
): Promise<boolean> {
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    select: { minParticipants: true },
  });

  if (!session) return false;

  const joinedCount = await prisma.sessionParticipant.count({
    where: {
      sessionId,
      status: ParticipantStatus.JOINED,
    },
  });

  // Check user is actually joined
  const participant = await prisma.sessionParticipant.findUnique({
    where: { sessionId_userId: { sessionId, userId } },
    select: { status: true },
  });

  if (!participant || participant.status !== ParticipantStatus.JOINED) {
    return false;
  }

  // If removing this user drops count below min, they're the last above min
  return joinedCount <= session.minParticipants;
}

// ---------------------------------------------------------------------------
// Promote from waitlist
// ---------------------------------------------------------------------------

/**
 * Promote the highest-priority waitlisted person to JOINED.
 * Priority: highest reliability score, then earliest joinedAt.
 *
 * Returns the promoted user's ID, or null if no one is waitlisted.
 */
export async function promoteFromWaitlist(
  sessionId: string
): Promise<string | null> {
  return await prisma.$transaction(async (tx) => {
    // Get the session to ensure it exists and isn't completed/canceled
    const session = await tx.session.findUnique({
      where: { id: sessionId },
      select: { id: true, state: true, maxParticipants: true },
    });

    if (
      !session ||
      session.state === SessionState.COMPLETED ||
      session.state === SessionState.CANCELED
    ) {
      return null;
    }

    // Check there's room (current joined count < max)
    const joinedCount = await tx.sessionParticipant.count({
      where: {
        sessionId,
        status: ParticipantStatus.JOINED,
      },
    });

    if (joinedCount >= session.maxParticipants) {
      console.log(
        `[lifecycle] Session ${sessionId} is full, cannot promote from waitlist`
      );
      return null;
    }

    // Find the best waitlisted candidate
    // Order: position ASC (if set), then reliability DESC, then joinedAt ASC
    const waitlisted = await tx.sessionParticipant.findMany({
      where: {
        sessionId,
        status: ParticipantStatus.WAITLISTED,
      },
      include: { user: { select: { id: true, reliabilityScore: true } } },
      orderBy: [
        { position: "asc" },
        { joinedAt: "asc" },
      ],
    });

    if (waitlisted.length === 0) return null;

    // Secondary sort by reliability score (descending) for candidates
    // at the same position
    waitlisted.sort((a, b) => {
      // If both have positions, compare positions first
      if (a.position !== null && b.position !== null) {
        if (a.position !== b.position) return a.position - b.position;
      }
      // Then by reliability descending
      if (a.user.reliabilityScore !== b.user.reliabilityScore) {
        return b.user.reliabilityScore - a.user.reliabilityScore;
      }
      // Then by join time ascending
      return a.joinedAt.getTime() - b.joinedAt.getTime();
    });

    const promoted = waitlisted[0];

    // Promote: change status to JOINED, clear position
    await tx.sessionParticipant.update({
      where: { id: promoted.id },
      data: {
        status: ParticipantStatus.JOINED,
        position: null,
      },
    });

    // Re-number remaining waitlist positions
    const remaining = waitlisted.slice(1);
    for (let i = 0; i < remaining.length; i++) {
      await tx.sessionParticipant.update({
        where: { id: remaining[i].id },
        data: { position: i + 1 },
      });
    }

    // Create notification for promoted user
    await tx.notification.create({
      data: {
        userId: promoted.userId,
        type: NotificationType.PROMOTED_FROM_WAITLIST,
        title: "You're in!",
        body: "A spot opened up and you've been promoted from the waitlist.",
        metadata: { sessionId },
      },
    });

    console.log(
      `[lifecycle] Promoted user ${promoted.userId} from waitlist for session ${sessionId}`
    );

    return promoted.userId;
  });
}

// ---------------------------------------------------------------------------
// Periodic state transition engine
// ---------------------------------------------------------------------------

export interface StateTransitionResult {
  confirmed: string[];
  locked: string[];
  completed: string[];
  canceled: string[];
}

/**
 * Check all active sessions and update their states based on current time
 * and participant counts. Should be called periodically (e.g., every 5 min).
 *
 * Transitions:
 *   FORMING  -> CONFIRMED   when joinedCount >= minParticipants
 *   CONFIRMED -> LOCKED     when now >= lockAt (6h before scheduledAt)
 *   LOCKED   -> COMPLETED   when now >= scheduledAt + durationMin
 *   FORMING  -> CANCELED    when now >= lockAt and joinedCount < minParticipants
 */
export async function checkAndUpdateSessionStates(): Promise<StateTransitionResult> {
  const now = new Date();

  const result: StateTransitionResult = {
    confirmed: [],
    locked: [],
    completed: [],
    canceled: [],
  };

  // =========================================================================
  // 1. FORMING -> CONFIRMED (reached minimum participants)
  // =========================================================================
  const formingSessions = await prisma.session.findMany({
    where: { state: SessionState.FORMING },
    include: {
      participants: { where: { status: ParticipantStatus.JOINED } },
    },
  });

  for (const session of formingSessions) {
    const joinedCount = session.participants.length;

    if (now >= session.lockAt) {
      // Past lock time and still not enough people -> cancel
      if (joinedCount < session.minParticipants) {
        await cancelSession(session.id, session.participants.map((p) => p.userId));
        result.canceled.push(session.id);
        continue;
      }
    }

    if (joinedCount >= session.minParticipants) {
      await prisma.session.update({
        where: { id: session.id },
        data: { state: SessionState.CONFIRMED },
      });

      // Notify all joined participants
      await notifyParticipants(
        session.participants.map((p) => p.userId),
        NotificationType.SESSION_CONFIRMED,
        "Session Confirmed!",
        "Your session has enough participants and is now confirmed.",
        { sessionId: session.id }
      );

      console.log(
        `[lifecycle] Session ${session.id} transitioned FORMING -> CONFIRMED (${joinedCount} participants)`
      );
      result.confirmed.push(session.id);
    }
  }

  // =========================================================================
  // 2. CONFIRMED -> LOCKED (within 6h of start)
  // =========================================================================
  const confirmedSessions = await prisma.session.findMany({
    where: {
      state: SessionState.CONFIRMED,
      lockAt: { lte: now },
    },
    include: {
      participants: { where: { status: ParticipantStatus.JOINED } },
    },
  });

  for (const session of confirmedSessions) {
    await prisma.session.update({
      where: { id: session.id },
      data: { state: SessionState.LOCKED },
    });

    console.log(
      `[lifecycle] Session ${session.id} transitioned CONFIRMED -> LOCKED`
    );
    result.locked.push(session.id);
  }

  // =========================================================================
  // 3. LOCKED -> COMPLETED (past scheduled time + duration)
  // =========================================================================
  const lockedSessions = await prisma.session.findMany({
    where: { state: SessionState.LOCKED },
  });

  for (const session of lockedSessions) {
    const endTime = new Date(
      session.scheduledAt.getTime() + session.durationMin * 60 * 1000
    );

    if (now >= endTime) {
      await prisma.session.update({
        where: { id: session.id },
        data: { state: SessionState.COMPLETED },
      });

      // Mark all JOINED participants as ATTENDED
      await prisma.sessionParticipant.updateMany({
        where: {
          sessionId: session.id,
          status: ParticipantStatus.JOINED,
        },
        data: { status: ParticipantStatus.ATTENDED },
      });

      // Cancel any remaining waitlisted participants
      await prisma.sessionParticipant.updateMany({
        where: {
          sessionId: session.id,
          status: ParticipantStatus.WAITLISTED,
        },
        data: {
          status: ParticipantStatus.CANCELED,
          canceledAt: now,
        },
      });

      // Notify participants that the session is complete
      const attendees = await prisma.sessionParticipant.findMany({
        where: {
          sessionId: session.id,
          status: ParticipantStatus.ATTENDED,
        },
        select: { userId: true },
      });

      await notifyParticipants(
        attendees.map((a) => a.userId),
        NotificationType.SESSION_COMPLETED,
        "Session Complete",
        "Thanks for attending! How did it go?",
        { sessionId: session.id }
      );

      console.log(
        `[lifecycle] Session ${session.id} transitioned LOCKED -> COMPLETED`
      );
      result.completed.push(session.id);
    }
  }

  // =========================================================================
  // 4. Also check CONFIRMED sessions that somehow lost participants below min
  //    (edge case: someone canceled after confirmation but before lock)
  // =========================================================================
  const reCheckConfirmed = await prisma.session.findMany({
    where: {
      state: SessionState.CONFIRMED,
      lockAt: { gt: now }, // not yet at lock time
    },
    include: {
      participants: { where: { status: ParticipantStatus.JOINED } },
    },
  });

  for (const session of reCheckConfirmed) {
    if (session.participants.length < session.minParticipants) {
      // Revert to FORMING so more people can join
      await prisma.session.update({
        where: { id: session.id },
        data: { state: SessionState.FORMING },
      });

      console.log(
        `[lifecycle] Session ${session.id} reverted CONFIRMED -> FORMING ` +
          `(dropped to ${session.participants.length}/${session.minParticipants})`
      );
    }
  }

  console.log(
    `[lifecycle] State check complete. ` +
      `Confirmed: ${result.confirmed.length}, ` +
      `Locked: ${result.locked.length}, ` +
      `Completed: ${result.completed.length}, ` +
      `Canceled: ${result.canceled.length}`
  );

  return result;
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Cancel a session and notify all joined participants.
 */
async function cancelSession(
  sessionId: string,
  joinedUserIds: string[]
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.session.update({
      where: { id: sessionId },
      data: { state: SessionState.CANCELED },
    });

    // Mark all participants as canceled
    await tx.sessionParticipant.updateMany({
      where: { sessionId },
      data: {
        status: ParticipantStatus.CANCELED,
        canceledAt: new Date(),
      },
    });
  });

  // Notify outside transaction (non-critical)
  await notifyParticipants(
    joinedUserIds,
    NotificationType.SESSION_CANCELED,
    "Session Canceled",
    "Unfortunately, the session didn't reach enough participants and has been canceled.",
    { sessionId }
  );

  console.log(
    `[lifecycle] Session ${sessionId} CANCELED (insufficient participants)`
  );
}

/**
 * Create notifications for a list of users.
 */
async function notifyParticipants(
  userIds: string[],
  type: NotificationType,
  title: string,
  body: string,
  metadata: Prisma.InputJsonValue
): Promise<void> {
  if (userIds.length === 0) return;

  await prisma.notification.createMany({
    data: userIds.map((userId) => ({
      userId,
      type,
      title,
      body,
      metadata,
    })),
  });
}

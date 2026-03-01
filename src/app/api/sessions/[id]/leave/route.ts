import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { apiHandler, successResponse } from "@/lib/api-handler";
import { badRequest, forbidden, notFound } from "@/lib/errors";
import {
  getCancelQuota,
  incrementCancelCount,
  updateReliability,
} from "@/lib/reliability";
import { createNotification } from "@/lib/notifications";

/**
 * POST /api/sessions/[id]/leave
 * Leave a session or waitlist.
 *
 * Logic:
 * - If session is locked (within 6h of start), user cannot leave (must cancel via admin).
 * - Check cancellation quota based on plan tier.
 * - If user is the last person above the min participant threshold, warn on first call.
 *   Client must send { confirmCancel: true } to proceed.
 * - Auto-promote from waitlist if a spot opens.
 * - Update reliability score based on timing.
 */
export const POST = apiHandler(
  async (
    req: Request,
    context?: { params: Record<string, string> }
  ): Promise<NextResponse> => {
    const { userId } = await authenticateRequest(req);
    const sessionId = context?.params?.id;

    if (!sessionId) {
      throw notFound("Session not found");
    }

    let body: { confirmCancel?: boolean } = {};
    try {
      body = await req.json();
    } catch {
      // Body may be empty on first call (warning request)
    }

    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        activity: { select: { name: true } },
        participants: {
          orderBy: { joinedAt: "asc" },
        },
      },
    });

    if (!session) {
      throw notFound("Session not found");
    }

    // Find user's participation
    const myParticipation = session.participants.find(
      (p) =>
        p.userId === userId &&
        (p.status === "JOINED" || p.status === "WAITLISTED")
    );

    if (!myParticipation) {
      throw badRequest("You are not a participant in this session");
    }

    // If session is completed or canceled, can't leave
    if (session.state === "COMPLETED" || session.state === "CANCELED") {
      throw badRequest(`Cannot leave a ${session.state.toLowerCase()} session`);
    }

    // Check if session is locked (within 6 hours of start)
    const now = new Date();
    const isLocked = session.state === "LOCKED" || now >= session.lockAt;

    if (isLocked && myParticipation.status === "JOINED") {
      throw forbidden(
        "Session is locked (within 6 hours of start). Contact an admin to cancel."
      );
    }

    // If user is on waitlist, just remove them (no quota/reliability impact)
    if (myParticipation.status === "WAITLISTED") {
      await prisma.sessionParticipant.update({
        where: { id: myParticipation.id },
        data: { status: "CANCELED", canceledAt: now },
      });

      // Reorder remaining waitlist positions
      const remainingWaitlisted = session.participants
        .filter(
          (p) =>
            p.status === "WAITLISTED" &&
            p.id !== myParticipation.id &&
            p.position !== null
        )
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

      for (let i = 0; i < remainingWaitlisted.length; i++) {
        await prisma.sessionParticipant.update({
          where: { id: remainingWaitlisted[i].id },
          data: { position: i + 1 },
        });
      }

      return successResponse({
        message: "You have been removed from the waitlist.",
      });
    }

    // --- User is JOINED ---

    // Check cancellation quota
    const quota = await getCancelQuota(userId);
    if (quota.remaining <= 0) {
      throw forbidden(
        `You have used all ${quota.max} cancellations for this month. Upgrade your plan for more.`
      );
    }

    // Check if user is the last one above minimum
    const joinedCount = session.participants.filter(
      (p) => p.status === "JOINED"
    ).length;
    const isLastAboveMin = joinedCount <= session.minParticipants;

    if (isLastAboveMin && !body.confirmCancel) {
      // Return warning - client must confirm
      return successResponse({
        warning: true,
        isLastAboveMin: true,
        message:
          "You are the last participant above the minimum. Leaving may cause the session to be canceled. Send { confirmCancel: true } to proceed.",
        joinedCount,
        minParticipants: session.minParticipants,
      });
    }

    // Proceed with leaving
    await prisma.sessionParticipant.update({
      where: { id: myParticipation.id },
      data: { status: "CANCELED", canceledAt: now },
    });

    // Increment cancel count
    await incrementCancelCount(userId);

    // Determine if this is early or late cancel for reliability
    const hoursUntilSession =
      (session.scheduledAt.getTime() - now.getTime()) / (1000 * 60 * 60);
    const reliabilityEvent =
      hoursUntilSession >= 24 ? "CANCELED_EARLY" : "CANCELED_LATE";

    await updateReliability(userId, reliabilityEvent, sessionId);

    // Auto-promote from waitlist
    const nextWaitlisted = session.participants
      .filter((p) => p.status === "WAITLISTED")
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))[0];

    if (nextWaitlisted) {
      await prisma.sessionParticipant.update({
        where: { id: nextWaitlisted.id },
        data: { status: "JOINED", position: null },
      });

      // Notify the promoted user
      await createNotification(
        nextWaitlisted.userId,
        "PROMOTED_FROM_WAITLIST",
        "You're in!",
        `A spot opened up in the ${session.activity.name} session. You've been promoted from the waitlist.`,
        { sessionId }
      );

      // Reorder remaining waitlist
      const remainingWaitlisted = session.participants
        .filter(
          (p) =>
            p.status === "WAITLISTED" &&
            p.id !== nextWaitlisted.id &&
            p.position !== null
        )
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

      for (let i = 0; i < remainingWaitlisted.length; i++) {
        await prisma.sessionParticipant.update({
          where: { id: remainingWaitlisted[i].id },
          data: { position: i + 1 },
        });
      }
    }

    // Check if session should drop back to FORMING
    const newJoinedCount =
      joinedCount - 1 + (nextWaitlisted ? 1 : 0);
    if (
      session.state === "CONFIRMED" &&
      newJoinedCount < session.minParticipants
    ) {
      await prisma.session.update({
        where: { id: sessionId },
        data: { state: "FORMING" },
      });

      // Notify remaining participants
      const remainingJoined = session.participants
        .filter(
          (p) =>
            p.status === "JOINED" &&
            p.userId !== userId
        )
        .map((p) => p.userId);

      for (const pId of remainingJoined) {
        await createNotification(
          pId,
          "LAST_ABOVE_MIN",
          "Session needs more participants",
          `The ${session.activity.name} session is below the minimum. It may be canceled if more people don't join.`,
          { sessionId }
        );
      }
    }

    return successResponse({
      message: "You have left the session.",
      reliabilityEvent,
      promotedFromWaitlist: nextWaitlisted?.userId ?? null,
    });
  }
);

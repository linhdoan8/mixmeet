import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { apiHandler, successResponse } from "@/lib/api-handler";
import { badRequest, forbidden, notFound } from "@/lib/errors";
import { createBulkNotifications } from "@/lib/notifications";

/**
 * POST /api/sessions/[id]/cancel
 * Cancel an entire session (admin only or system-triggered).
 * Body: { reason?: string }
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

    let body: { reason?: string } = {};
    try {
      body = await req.json();
    } catch {
      // Body may be empty
    }

    // Verify user is admin
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { isAdmin: true },
    });

    if (!user?.isAdmin) {
      throw forbidden("Only admins can cancel sessions");
    }

    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        activity: { select: { name: true } },
        participants: {
          where: { status: { in: ["JOINED", "WAITLISTED"] } },
          select: { userId: true },
        },
      },
    });

    if (!session) {
      throw notFound("Session not found");
    }

    if (session.state === "CANCELED") {
      throw badRequest("Session is already canceled");
    }

    if (session.state === "COMPLETED") {
      throw badRequest("Cannot cancel a completed session");
    }

    // Cancel the session
    await prisma.session.update({
      where: { id: sessionId },
      data: { state: "CANCELED" },
    });

    // Update all active participants to CANCELED
    await prisma.sessionParticipant.updateMany({
      where: {
        sessionId,
        status: { in: ["JOINED", "WAITLISTED"] },
      },
      data: {
        status: "CANCELED",
        canceledAt: new Date(),
      },
    });

    // Notify all participants
    const participantUserIds = session.participants.map((p) => p.userId);

    if (participantUserIds.length > 0) {
      const reason = body.reason
        ? ` Reason: ${body.reason}`
        : "";

      await createBulkNotifications(
        participantUserIds,
        "SESSION_CANCELED",
        "Session Canceled",
        `The ${session.activity.name} session has been canceled by an admin.${reason}`,
        { sessionId, reason: body.reason ?? null }
      );
    }

    return successResponse({
      message: "Session has been canceled.",
      notifiedCount: participantUserIds.length,
    });
  }
);

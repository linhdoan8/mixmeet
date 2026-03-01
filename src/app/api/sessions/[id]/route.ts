import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { apiHandler, successResponse } from "@/lib/api-handler";
import { notFound } from "@/lib/errors";

/**
 * GET /api/sessions/[id]
 * Get detailed information about a specific session.
 */
export const GET = apiHandler(
  async (
    req: Request,
    context?: { params: Record<string, string> }
  ): Promise<NextResponse> => {
    const { userId } = await authenticateRequest(req);
    const sessionId = context?.params?.id;

    if (!sessionId) {
      throw notFound("Session not found");
    }

    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        activity: {
          select: {
            id: true,
            name: true,
            slug: true,
            emoji: true,
            type: true,
            minPlayers: true,
            maxPlayers: true,
            description: true,
          },
        },
        participants: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                avatarUrl: true,
                reliabilityScore: true,
                reliabilityBadge: true,
              },
            },
          },
          orderBy: [
            { status: "asc" },
            { joinedAt: "asc" },
          ],
        },
      },
    });

    if (!session) {
      throw notFound("Session not found");
    }

    const joined = session.participants.filter((p) => p.status === "JOINED");
    const waitlisted = session.participants.filter((p) => p.status === "WAITLISTED");
    const myParticipation = session.participants.find((p) => p.userId === userId);

    // Determine if user can join
    const canJoin =
      !myParticipation &&
      (session.state === "FORMING" || session.state === "CONFIRMED") &&
      session.scheduledAt > new Date();

    // Determine if session is full (would go to waitlist)
    const wouldWaitlist = joined.length >= session.maxParticipants;

    // Check if session is locked (within 6h of start)
    const isLocked = session.state === "LOCKED" || new Date() >= session.lockAt;

    return successResponse({
      session: {
        ...session,
        participantCount: joined.length,
        waitlistCount: waitlisted.length,
        myStatus: myParticipation?.status ?? null,
        canJoin,
        wouldWaitlist,
        isLocked,
      },
    });
  }
);

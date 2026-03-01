import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { apiHandler, successResponse } from "@/lib/api-handler";

/**
 * GET /api/sessions/browse
 * Browse open sessions that the user can join.
 */
export const GET = apiHandler(async (req: Request): Promise<NextResponse> => {
  const { userId } = await authenticateRequest(req);

  const now = new Date();

  const sessions = await prisma.session.findMany({
    where: {
      state: { in: ["FORMING", "CONFIRMED"] },
      scheduledAt: { gt: now },
    },
    include: {
      activity: {
        select: {
          id: true,
          name: true,
          slug: true,
          emoji: true,
          type: true,
        },
      },
      _count: {
        select: {
          participants: {
            where: { status: "JOINED" },
          },
        },
      },
      participants: {
        where: { userId },
        select: { status: true },
      },
    },
    orderBy: { scheduledAt: "asc" },
    take: 50,
  });

  const enriched = sessions.map((session) => ({
    id: session.id,
    activity: session.activity,
    state: session.state,
    title: session.title,
    venueName: session.venueName,
    scheduledAt: session.scheduledAt,
    lockAt: session.lockAt,
    minParticipants: session.minParticipants,
    maxParticipants: session.maxParticipants,
    participantCount: session._count.participants,
    alreadyJoined: session.participants.length > 0,
  }));

  return successResponse({ sessions: enriched });
});

import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { apiHandler, successResponse } from "@/lib/api-handler";

/**
 * GET /api/sessions
 * List sessions for the current user.
 * Query params: status (upcoming|past|all), page, limit
 */
export const GET = apiHandler(async (req: Request): Promise<NextResponse> => {
  const { userId } = await authenticateRequest(req);

  const url = new URL(req.url);
  const status = url.searchParams.get("status") ?? "upcoming";
  const page = Math.max(1, parseInt(url.searchParams.get("page") ?? "1", 10));
  const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get("limit") ?? "20", 10)));

  const now = new Date();

  // Build the session filter based on the user's participation
  const participantFilter = {
    some: {
      userId,
      status: { in: ["JOINED" as const, "WAITLISTED" as const] },
    },
  };

  // Time-based filter
  const timeFilter =
    status === "upcoming"
      ? { scheduledAt: { gte: now } }
      : status === "past"
        ? { scheduledAt: { lt: now } }
        : {};

  // Exclude canceled sessions from upcoming view
  const stateFilter =
    status === "upcoming"
      ? { state: { not: "CANCELED" as const } }
      : {};

  const where = {
    participants: participantFilter,
    ...timeFilter,
    ...stateFilter,
  };

  const [sessions, total] = await Promise.all([
    prisma.session.findMany({
      where,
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
        participants: {
          select: {
            id: true,
            userId: true,
            status: true,
            position: true,
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                avatarUrl: true,
                reliabilityBadge: true,
              },
            },
          },
        },
      },
      orderBy: { scheduledAt: status === "past" ? "desc" : "asc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.session.count({ where }),
  ]);

  // Enrich sessions with computed fields
  const enrichedSessions = sessions.map((session) => {
    const joined = session.participants.filter((p) => p.status === "JOINED");
    const waitlisted = session.participants.filter((p) => p.status === "WAITLISTED");
    const myParticipation = session.participants.find((p) => p.userId === userId);

    return {
      ...session,
      participantCount: joined.length,
      waitlistCount: waitlisted.length,
      myStatus: myParticipation?.status ?? null,
    };
  });

  return successResponse({
    sessions: enrichedSessions,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

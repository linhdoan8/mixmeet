import { NextResponse } from "next/server";
import { apiHandler, successResponse } from "@/lib/api-handler";
import { authenticateRequest } from "@/lib/auth";
import prisma from "@/lib/prisma";

// ============================================================================
// GET /api/admin/dashboard - Return admin dashboard stats
// ============================================================================

export const GET = apiHandler(async (req: Request) => {
  const isDev = process.env.NODE_ENV === "development";

  // In production, require admin authentication
  if (!isDev) {
    const { userId } = await authenticateRequest(req);
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { isAdmin: true },
    });

    if (!user?.isAdmin) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "FORBIDDEN", message: "Admin access required" },
        },
        { status: 403 }
      );
    }
  }

  // Total users
  const totalUsers = await prisma.user.count();
  const activeUsers = await prisma.user.count({ where: { isActive: true } });

  // Users by plan tier
  const usersByPlan = await prisma.user.groupBy({
    by: ["planTier"],
    _count: { id: true },
  });

  // Average reliability score
  const reliabilityAgg = await prisma.user.aggregate({
    _avg: { reliabilityScore: true },
    _min: { reliabilityScore: true },
    _max: { reliabilityScore: true },
  });

  // Users by reliability badge
  const usersByBadge = await prisma.user.groupBy({
    by: ["reliabilityBadge"],
    _count: { id: true },
  });

  // Active sessions (not completed or canceled)
  const activeSessions = await prisma.session.count({
    where: {
      state: { in: ["FORMING", "CONFIRMED", "LOCKED"] },
    },
  });

  // Sessions by state
  const sessionsByState = await prisma.session.groupBy({
    by: ["state"],
    _count: { id: true },
  });

  // Most popular activities (by number of user preferences)
  const popularActivities = await prisma.activity.findMany({
    select: {
      id: true,
      name: true,
      emoji: true,
      type: true,
      _count: {
        select: {
          userPreferences: true,
          sessions: true,
        },
      },
    },
    orderBy: {
      userPreferences: {
        _count: "desc",
      },
    },
    take: 10,
  });

  // Recent cancellations (last 7 days)
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const recentCancellations = await prisma.sessionParticipant.findMany({
    where: {
      status: "CANCELED",
      canceledAt: {
        gte: sevenDaysAgo,
      },
    },
    select: {
      id: true,
      canceledAt: true,
      user: {
        select: {
          firstName: true,
          lastName: true,
          email: true,
          reliabilityScore: true,
        },
      },
      session: {
        select: {
          title: true,
          scheduledAt: true,
          activity: {
            select: { name: true, emoji: true },
          },
        },
      },
    },
    orderBy: {
      canceledAt: "desc",
    },
    take: 20,
  });

  // Recent sessions (upcoming)
  const upcomingSessions = await prisma.session.findMany({
    where: {
      scheduledAt: { gte: new Date() },
      state: { in: ["FORMING", "CONFIRMED", "LOCKED"] },
    },
    select: {
      id: true,
      title: true,
      state: true,
      scheduledAt: true,
      durationMin: true,
      minParticipants: true,
      maxParticipants: true,
      skillLevel: true,
      vibeTags: true,
      activity: {
        select: { name: true, emoji: true, type: true },
      },
      _count: {
        select: {
          participants: {
            where: { status: "JOINED" },
          },
        },
      },
    },
    orderBy: {
      scheduledAt: "asc",
    },
    take: 20,
  });

  // Canceled sessions in the last 30 days
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const canceledSessionsCount = await prisma.session.count({
    where: {
      state: "CANCELED",
      updatedAt: { gte: thirtyDaysAgo },
    },
  });

  return successResponse({
    users: {
      total: totalUsers,
      active: activeUsers,
      byPlan: usersByPlan.map((p) => ({
        plan: p.planTier,
        count: p._count.id,
      })),
      byBadge: usersByBadge.map((b) => ({
        badge: b.reliabilityBadge,
        count: b._count.id,
      })),
      reliability: {
        average: Math.round(reliabilityAgg._avg.reliabilityScore ?? 0),
        min: reliabilityAgg._min.reliabilityScore ?? 0,
        max: reliabilityAgg._max.reliabilityScore ?? 0,
      },
    },
    sessions: {
      active: activeSessions,
      byState: sessionsByState.map((s) => ({
        state: s.state,
        count: s._count.id,
      })),
      canceledLast30Days: canceledSessionsCount,
      upcoming: upcomingSessions.map((s) => ({
        id: s.id,
        title: s.title,
        state: s.state,
        scheduledAt: s.scheduledAt,
        durationMin: s.durationMin,
        activity: s.activity,
        participantCount: s._count.participants,
        minParticipants: s.minParticipants,
        maxParticipants: s.maxParticipants,
        skillLevel: s.skillLevel,
        vibeTags: s.vibeTags,
      })),
    },
    activities: {
      popular: popularActivities.map((a) => ({
        id: a.id,
        name: a.name,
        emoji: a.emoji,
        type: a.type,
        preferenceCount: a._count.userPreferences,
        sessionCount: a._count.sessions,
      })),
    },
    cancellations: {
      recent: recentCancellations.map((c) => ({
        id: c.id,
        canceledAt: c.canceledAt,
        user: {
          name: `${c.user.firstName} ${c.user.lastName}`,
          email: c.user.email,
          reliabilityScore: c.user.reliabilityScore,
        },
        session: {
          title: c.session.title,
          scheduledAt: c.session.scheduledAt,
          activity: `${c.session.activity.emoji} ${c.session.activity.name}`,
        },
      })),
    },
  });
});

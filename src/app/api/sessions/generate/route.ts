import { NextResponse } from "next/server";
import { authenticateRequest, AuthError } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { generateWeeklySessions } from "@/lib/matching";

/**
 * POST /api/sessions/generate
 *
 * Admin-only endpoint that triggers weekly session generation.
 *
 * Body (optional):
 *   { weekStart?: string }   ISO date string; defaults to next Monday.
 *
 * Returns the list of generated sessions with participant counts.
 */
export async function POST(req: Request) {
  try {
    // --- Authenticate ---
    const { userId } = await authenticateRequest(req);

    // --- Authorize (admin only) ---
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { isAdmin: true },
    });

    if (!user || !user.isAdmin) {
      return NextResponse.json(
        { success: false, error: "Forbidden: admin access required" },
        { status: 403 }
      );
    }

    // --- Parse body ---
    let weekStart: Date;

    try {
      const body = await req.json().catch(() => ({}));
      if (body.weekStart) {
        weekStart = new Date(body.weekStart);
        if (isNaN(weekStart.getTime())) {
          return NextResponse.json(
            { success: false, error: "Invalid weekStart date" },
            { status: 400 }
          );
        }
      } else {
        weekStart = getNextMonday();
      }
    } catch {
      weekStart = getNextMonday();
    }

    console.log(
      `[api/sessions/generate] Admin ${userId} triggered generation for week ${weekStart.toISOString()}`
    );

    // --- Generate sessions ---
    const sessions = await generateWeeklySessions(weekStart);

    return NextResponse.json(
      {
        success: true,
        data: {
          weekStart: weekStart.toISOString(),
          sessionsCreated: sessions.length,
          sessions: sessions.map((s) => ({
            sessionId: s.sessionId,
            activityName: s.activityName,
            scheduledAt: s.scheduledAt.toISOString(),
            participantCount: s.participantCount,
            skillLevel: s.skillLevel,
            vibeTags: s.vibeTags,
            state: s.state,
          })),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { success: false, error: err.message },
        { status: err.statusCode }
      );
    }

    console.error("[api/sessions/generate] Unexpected error:", err);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * Compute the next Monday at midnight (local time).
 */
function getNextMonday(): Date {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0=Sun, 1=Mon, ...
  const daysUntilMonday = dayOfWeek === 0 ? 1 : dayOfWeek === 1 ? 7 : 8 - dayOfWeek;
  const monday = new Date(now);
  monday.setDate(now.getDate() + daysUntilMonday);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

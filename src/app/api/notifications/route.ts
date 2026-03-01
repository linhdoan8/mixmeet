import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { apiHandler, successResponse } from "@/lib/api-handler";
import { badRequest } from "@/lib/errors";

/**
 * GET /api/notifications
 * List notifications for the authenticated user, paginated.
 * Query params: page (default 1), limit (default 20), unreadOnly (default false)
 */
export const GET = apiHandler(async (req: Request): Promise<NextResponse> => {
  const { userId } = await authenticateRequest(req);

  const url = new URL(req.url);
  const page = Math.max(1, parseInt(url.searchParams.get("page") ?? "1", 10));
  const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get("limit") ?? "20", 10)));
  const unreadOnly = url.searchParams.get("unreadOnly") === "true";

  const where = {
    userId,
    ...(unreadOnly ? { isRead: false } : {}),
  };

  const [notifications, total] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.notification.count({ where }),
  ]);

  return successResponse({
    notifications,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

/**
 * PATCH /api/notifications
 * Mark notifications as read.
 * Body: { ids: string[] } to mark specific ones, or { all: true } to mark all.
 */
export const PATCH = apiHandler(async (req: Request): Promise<NextResponse> => {
  const { userId } = await authenticateRequest(req);
  const body = await req.json();

  const { ids, all } = body as { ids?: string[]; all?: boolean };

  if (!ids && !all) {
    throw badRequest("Provide either 'ids' (array of notification IDs) or 'all: true'");
  }

  if (all) {
    await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  } else if (ids && Array.isArray(ids) && ids.length > 0) {
    await prisma.notification.updateMany({
      where: {
        id: { in: ids },
        userId, // Ensure ownership
      },
      data: { isRead: true },
    });
  }

  return successResponse({ message: "Notifications marked as read" });
});

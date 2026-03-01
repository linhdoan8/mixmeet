import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { apiHandler, successResponse } from "@/lib/api-handler";

/**
 * GET /api/activities
 * List all active activities. No auth required.
 */
export const GET = apiHandler(async (): Promise<NextResponse> => {
  const activities = await prisma.activity.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      slug: true,
      emoji: true,
      type: true,
      description: true,
      minPlayers: true,
      maxPlayers: true,
    },
    orderBy: { name: "asc" },
  });

  return successResponse(activities);
});

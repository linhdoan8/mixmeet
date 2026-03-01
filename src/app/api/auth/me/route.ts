import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { apiHandler, successResponse } from "@/lib/api-handler";
import { notFound } from "@/lib/errors";

export const GET = apiHandler(async (req: Request): Promise<NextResponse> => {
  const { userId } = await authenticateRequest(req);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      bio: true,
      avatarUrl: true,
      planTier: true,
      reliabilityScore: true,
      reliabilityBadge: true,
      cancelsThisMonth: true,
      isActive: true,
      isAdmin: true,
      createdAt: true,
      updatedAt: true,
      lastActiveAt: true,
      preferences: {
        where: { isActive: true },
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
        },
      },
    },
  });

  if (!user) {
    throw notFound("User not found");
  }

  return successResponse({ user });
});

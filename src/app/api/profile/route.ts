import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { apiHandler, successResponse } from "@/lib/api-handler";
import { notFound } from "@/lib/errors";

/**
 * GET /api/profile
 * Get the authenticated user's profile.
 */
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
      photoPosts: {
        orderBy: { createdAt: "desc" },
        take: 20,
      },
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
      _count: {
        select: {
          participants: {
            where: { status: "ATTENDED" },
          },
        },
      },
    },
  });

  if (!user) {
    throw notFound("User not found");
  }

  return successResponse({
    profile: {
      ...user,
      sessionsAttended: user._count.participants,
      _count: undefined,
    },
  });
});

/**
 * PATCH /api/profile
 * Update the authenticated user's profile (bio, avatarUrl).
 */
export const PATCH = apiHandler(async (req: Request): Promise<NextResponse> => {
  const { userId } = await authenticateRequest(req);
  const body = await req.json();

  const { bio, avatarUrl, firstName, lastName } = body;

  const updateData: Record<string, unknown> = {};
  if (bio !== undefined) updateData.bio = bio;
  if (avatarUrl !== undefined) updateData.avatarUrl = avatarUrl;
  if (firstName !== undefined) updateData.firstName = firstName;
  if (lastName !== undefined) updateData.lastName = lastName;

  const user = await prisma.user.update({
    where: { id: userId },
    data: updateData,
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
      isActive: true,
      updatedAt: true,
    },
  });

  return successResponse({ profile: user });
});

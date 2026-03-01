import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { apiHandler, successResponse } from "@/lib/api-handler";
import { notFound } from "@/lib/errors";

/**
 * GET /api/profile/[id]
 * View another user's public profile.
 */
export const GET = apiHandler(
  async (
    req: Request,
    context?: { params: Record<string, string> }
  ): Promise<NextResponse> => {
    // Require authentication to view profiles
    await authenticateRequest(req);

    const profileId = context?.params?.id;

    if (!profileId) {
      throw notFound("User not found");
    }

    const user = await prisma.user.findUnique({
      where: { id: profileId, isActive: true },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        bio: true,
        avatarUrl: true,
        reliabilityScore: true,
        reliabilityBadge: true,
        createdAt: true,
        lastActiveAt: true,
        photoPosts: {
          orderBy: { createdAt: "desc" },
          take: 20,
          select: {
            id: true,
            imageUrl: true,
            caption: true,
            createdAt: true,
          },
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
  }
);

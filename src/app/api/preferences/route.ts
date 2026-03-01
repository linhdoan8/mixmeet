import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { apiHandler, successResponse } from "@/lib/api-handler";
import { badRequest, notFound } from "@/lib/errors";

/**
 * GET /api/preferences
 * List all active preferences for the authenticated user.
 */
export const GET = apiHandler(async (req: Request): Promise<NextResponse> => {
  const { userId } = await authenticateRequest(req);

  const preferences = await prisma.userPreference.findMany({
    where: { userId, isActive: true },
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
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return successResponse({ preferences });
});

/**
 * POST /api/preferences
 * Add a new activity preference for the authenticated user.
 */
export const POST = apiHandler(async (req: Request): Promise<NextResponse> => {
  const { userId } = await authenticateRequest(req);
  const body = await req.json();

  const { activityId, skillLevel, vibeTags, availability } = body;

  if (!activityId) {
    throw badRequest("activityId is required");
  }

  // Verify activity exists
  const activity = await prisma.activity.findUnique({
    where: { id: activityId },
  });
  if (!activity) {
    throw notFound("Activity not found");
  }

  // Check if preference already exists (including inactive)
  const existing = await prisma.userPreference.findUnique({
    where: { userId_activityId: { userId, activityId } },
  });

  if (existing) {
    // Reactivate if it was deactivated, or update
    const preference = await prisma.userPreference.update({
      where: { id: existing.id },
      data: {
        isActive: true,
        skillLevel: skillLevel ?? existing.skillLevel,
        vibeTags: vibeTags ?? existing.vibeTags,
        availability: availability ?? existing.availability,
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
      },
    });

    return successResponse({ preference }, 200);
  }

  const preference = await prisma.userPreference.create({
    data: {
      userId,
      activityId,
      skillLevel: skillLevel ?? "BEGINNER",
      vibeTags: vibeTags ?? [],
      availability: availability ?? [],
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
    },
  });

  return successResponse({ preference }, 201);
});

/**
 * PATCH /api/preferences
 * Update an existing preference. Requires `id` in body.
 */
export const PATCH = apiHandler(async (req: Request): Promise<NextResponse> => {
  const { userId } = await authenticateRequest(req);
  const body = await req.json();

  const { id, activityId, skillLevel, vibeTags, availability } = body;

  if (!id) {
    throw badRequest("Preference id is required");
  }

  // Verify ownership
  const existing = await prisma.userPreference.findUnique({
    where: { id },
  });

  if (!existing || existing.userId !== userId) {
    throw notFound("Preference not found");
  }

  // Build update data
  const updateData: Record<string, unknown> = {};
  if (activityId !== undefined) updateData.activityId = activityId;
  if (skillLevel !== undefined) updateData.skillLevel = skillLevel;
  if (vibeTags !== undefined) updateData.vibeTags = vibeTags;
  if (availability !== undefined) updateData.availability = availability;

  const preference = await prisma.userPreference.update({
    where: { id },
    data: updateData,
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
  });

  return successResponse({ preference });
});

import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { apiHandler, successResponse } from "@/lib/api-handler";
import { badRequest } from "@/lib/errors";

/**
 * GET /api/profile/photo
 * List the authenticated user's photo posts.
 * Query params: page, limit
 */
export const GET = apiHandler(async (req: Request): Promise<NextResponse> => {
  const { userId } = await authenticateRequest(req);

  const url = new URL(req.url);
  const page = Math.max(1, parseInt(url.searchParams.get("page") ?? "1", 10));
  const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get("limit") ?? "20", 10)));

  const [photos, total] = await Promise.all([
    prisma.photoPost.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.photoPost.count({ where: { userId } }),
  ]);

  return successResponse({
    photos,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

/**
 * POST /api/profile/photo
 * Add a new photo post.
 * Body: { imageUrl: string, caption?: string }
 */
export const POST = apiHandler(async (req: Request): Promise<NextResponse> => {
  const { userId } = await authenticateRequest(req);
  const body = await req.json();

  const { imageUrl, caption } = body;

  if (!imageUrl || typeof imageUrl !== "string") {
    throw badRequest("imageUrl is required and must be a string");
  }

  // Basic URL validation
  try {
    new URL(imageUrl);
  } catch {
    throw badRequest("imageUrl must be a valid URL");
  }

  const photo = await prisma.photoPost.create({
    data: {
      userId,
      imageUrl,
      caption: caption ?? null,
    },
  });

  return successResponse({ photo }, 201);
});

import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyPassword, generateToken } from "@/lib/auth";
import { apiHandler, successResponse } from "@/lib/api-handler";
import { badRequest, unauthorized } from "@/lib/errors";

export const POST = apiHandler(async (req: Request): Promise<NextResponse> => {
  const body = await req.json();

  const { email, password } = body;

  if (!email || !password) {
    throw badRequest("email and password are required");
  }

  // Look up user
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
  });

  if (!user) {
    throw unauthorized("Invalid email or password");
  }

  if (!user.isActive) {
    throw unauthorized("This account has been deactivated");
  }

  // Verify password
  const isValid = await verifyPassword(password, user.passwordHash);
  if (!isValid) {
    throw unauthorized("Invalid email or password");
  }

  // Update last active
  await prisma.user.update({
    where: { id: user.id },
    data: { lastActiveAt: new Date() },
  });

  const token = generateToken(user.id);

  // Return user without sensitive fields
  const safeUser = {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    planTier: user.planTier,
    reliabilityScore: user.reliabilityScore,
    reliabilityBadge: user.reliabilityBadge,
    cancelsThisMonth: user.cancelsThisMonth,
    isAdmin: user.isAdmin,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };

  return successResponse({ user: safeUser, token });
});

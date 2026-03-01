import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { hashPassword, generateToken } from "@/lib/auth";
import { apiHandler, successResponse } from "@/lib/api-handler";
import { badRequest, conflict } from "@/lib/errors";

export const POST = apiHandler(async (req: Request): Promise<NextResponse> => {
  const body = await req.json();

  const { email, password, firstName, lastName } = body;

  // Validate required fields
  if (!email || !password || !firstName || !lastName) {
    throw badRequest("email, password, firstName, and lastName are required");
  }

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    throw badRequest("Invalid email format");
  }

  // Validate password strength
  if (password.length < 6) {
    throw badRequest("Password must be at least 6 characters long");
  }

  // Check if user already exists
  const existingUser = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
  });

  if (existingUser) {
    throw conflict("A user with this email already exists");
  }

  // Hash password and create user
  const passwordHash = await hashPassword(password);

  const user = await prisma.user.create({
    data: {
      email: email.toLowerCase().trim(),
      passwordHash,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
    },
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
      isAdmin: true,
      isActive: true,
      createdAt: true,
    },
  });

  const token = generateToken(user.id);

  return successResponse({ user, token }, 201);
});

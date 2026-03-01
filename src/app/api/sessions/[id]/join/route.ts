import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { apiHandler, successResponse } from "@/lib/api-handler";
import { badRequest, conflict, notFound } from "@/lib/errors";
import { createNotification } from "@/lib/notifications";

/**
 * POST /api/sessions/[id]/join
 * Join a session (or get placed on the waitlist if full).
 */
export const POST = apiHandler(
  async (
    req: Request,
    context?: { params: Record<string, string> }
  ): Promise<NextResponse> => {
    const { userId } = await authenticateRequest(req);
    const sessionId = context?.params?.id;

    if (!sessionId) {
      throw notFound("Session not found");
    }

    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        activity: { select: { name: true } },
        participants: {
          where: { status: { in: ["JOINED", "WAITLISTED"] } },
          orderBy: { joinedAt: "asc" },
        },
      },
    });

    if (!session) {
      throw notFound("Session not found");
    }

    // Check session state
    if (session.state !== "FORMING" && session.state !== "CONFIRMED") {
      throw badRequest(
        `Cannot join a session that is ${session.state.toLowerCase()}`
      );
    }

    // Check if session hasn't passed
    if (session.scheduledAt <= new Date()) {
      throw badRequest("Cannot join a session that has already started");
    }

    // Check if user is already a participant
    const existingParticipant = session.participants.find(
      (p) => p.userId === userId
    );
    if (existingParticipant) {
      throw conflict(
        `You are already ${existingParticipant.status === "JOINED" ? "in" : "on the waitlist for"} this session`
      );
    }

    // Determine if this is a direct join or waitlist
    const joinedCount = session.participants.filter(
      (p) => p.status === "JOINED"
    ).length;
    const isFull = joinedCount >= session.maxParticipants;

    if (isFull) {
      // Add to waitlist
      const waitlistCount = session.participants.filter(
        (p) => p.status === "WAITLISTED"
      ).length;

      const participant = await prisma.sessionParticipant.create({
        data: {
          sessionId,
          userId,
          status: "WAITLISTED",
          position: waitlistCount + 1,
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatarUrl: true,
            },
          },
        },
      });

      return successResponse(
        {
          participant,
          message: "Session is full. You have been added to the waitlist.",
          waitlistPosition: waitlistCount + 1,
        },
        201
      );
    }

    // Direct join
    const participant = await prisma.sessionParticipant.create({
      data: {
        sessionId,
        userId,
        status: "JOINED",
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
          },
        },
      },
    });

    // Check if session should transition to CONFIRMED
    const newJoinedCount = joinedCount + 1;
    if (
      session.state === "FORMING" &&
      newJoinedCount >= session.minParticipants
    ) {
      await prisma.session.update({
        where: { id: sessionId },
        data: { state: "CONFIRMED" },
      });

      // Notify all joined participants that session is confirmed
      const participantIds = session.participants
        .filter((p) => p.status === "JOINED")
        .map((p) => p.userId);
      participantIds.push(userId);

      for (const pId of participantIds) {
        await createNotification(
          pId,
          "SESSION_CONFIRMED",
          "Session Confirmed!",
          `${session.activity.name} session has enough participants and is confirmed.`,
          { sessionId }
        );
      }
    }

    return successResponse(
      {
        participant,
        message: "Successfully joined the session.",
      },
      201
    );
  }
);

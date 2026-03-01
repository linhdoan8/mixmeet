import prisma from "@/lib/prisma";
import { NotificationType, Prisma } from "@prisma/client";

/**
 * Create a notification for a user and persist it to the database.
 */
export async function createNotification(
  userId: string,
  type: NotificationType,
  title: string,
  body: string,
  metadata?: Record<string, string | number | boolean | null>
): Promise<void> {
  await prisma.notification.create({
    data: {
      userId,
      type,
      title,
      body,
      metadata: metadata
        ? (metadata as Prisma.InputJsonValue)
        : Prisma.JsonNull,
    },
  });
}

/**
 * Create notifications for multiple users at once (e.g., all session participants).
 */
export async function createBulkNotifications(
  userIds: string[],
  type: NotificationType,
  title: string,
  body: string,
  metadata?: Record<string, string | number | boolean | null>
): Promise<void> {
  if (userIds.length === 0) return;

  const metaValue = metadata
    ? (metadata as Prisma.InputJsonValue)
    : Prisma.JsonNull;

  await prisma.notification.createMany({
    data: userIds.map((userId) => ({
      userId,
      type,
      title,
      body,
      metadata: metaValue,
    })),
  });
}

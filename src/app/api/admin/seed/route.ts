import { NextResponse } from "next/server";
import { apiHandler, successResponse } from "@/lib/api-handler";
import { authenticateRequest } from "@/lib/auth";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";

// ============================================================================
// POST /api/admin/seed - Trigger database seed (admin only or dev mode)
// ============================================================================

export const POST = apiHandler(async (req: Request) => {
  const isDev = process.env.NODE_ENV === "development";

  // In production, require admin authentication
  if (!isDev) {
    const { userId } = await authenticateRequest(req);
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { isAdmin: true },
    });

    if (!user?.isAdmin) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "FORBIDDEN", message: "Admin access required" },
        },
        { status: 403 }
      );
    }
  }

  // Run seed inline (simplified version for API trigger)
  const stats = await runSeed();

  return successResponse({
    message: "Database seeded successfully",
    stats,
  });
});

// ============================================================================
// Inline seed logic (mirrors prisma/seed.ts)
// ============================================================================

const ACTIVITIES = [
  { name: "Tennis", slug: "tennis", type: "VENUE" as const, emoji: "\ud83c\udfbe", minPlayers: 2, maxPlayers: 4, description: "Rally, serve, and volley with fellow tennis enthusiasts" },
  { name: "Running", slug: "running", type: "PUBLIC" as const, emoji: "\ud83c\udfc3", minPlayers: 2, maxPlayers: 10, description: "Group runs through parks and trails" },
  { name: "Boxing", slug: "boxing", type: "VENUE" as const, emoji: "\ud83e\udd4a", minPlayers: 2, maxPlayers: 6, description: "Sparring sessions and pad work" },
  { name: "Yoga", slug: "yoga", type: "VENUE" as const, emoji: "\ud83e\uddd8", minPlayers: 2, maxPlayers: 12, description: "Flow together in a calming group session" },
  { name: "Basketball", slug: "basketball", type: "VENUE" as const, emoji: "\ud83c\udfc0", minPlayers: 4, maxPlayers: 10, description: "Pick-up games and shooting around" },
  { name: "Coffee Chat", slug: "coffee-chat", type: "VENUE" as const, emoji: "\u2615", minPlayers: 2, maxPlayers: 4, description: "Casual conversations over great coffee" },
  { name: "Home Party", slug: "home-party", type: "HOST" as const, emoji: "\ud83c\udf89", minPlayers: 4, maxPlayers: 15, description: "Hosted gatherings at someone's place" },
  { name: "Park Workout", slug: "park-workout", type: "PUBLIC" as const, emoji: "\ud83d\udcaa", minPlayers: 2, maxPlayers: 8, description: "Outdoor fitness sessions in the park" },
  { name: "Board Games", slug: "board-games", type: "VENUE" as const, emoji: "\ud83c\udfb2", minPlayers: 3, maxPlayers: 8, description: "Strategy, luck, and lots of laughs" },
  { name: "Swimming", slug: "swimming", type: "VENUE" as const, emoji: "\ud83c\udfca", minPlayers: 2, maxPlayers: 6, description: "Lap swimming and pool hangouts" },
];

const FIRST_NAMES = [
  "Wei", "Priya", "Jun", "Aisha", "Raj", "Mei", "Farhan", "Sakura", "Arjun", "Lian",
  "Siti", "Kai", "Nurul", "Ravi", "Yuki", "Zhi", "Ananya", "Hassan", "Ling", "Deepa",
  "Ahmad", "Chen", "Kavya", "Imran", "Hana", "Vikram", "Xin", "Nadia", "Tao", "Shreya",
  "Daniel", "Sarah", "Marcus", "Emily", "James", "Rachel", "Ben", "Sophie", "Alex", "Grace",
  "Ethan", "Chloe", "Ryan", "Olivia", "Nathan", "Isabella", "Lucas", "Mia", "Adam", "Zara",
];

const LAST_NAMES = [
  "Tan", "Singh", "Lee", "Ahmad", "Patel", "Wong", "Kumar", "Nakamura", "Chen", "Hassan",
  "Lim", "Sharma", "Ng", "Malik", "Suzuki", "Wang", "Krishnan", "Ibrahim", "Lin", "Gupta",
  "Ong", "Menon", "Koh", "Ali", "Park", "Teo", "Rajan", "Yusof", "Goh", "Nair",
  "Davis", "Wilson", "Taylor", "Brown", "Martinez", "Anderson", "Thomas", "Jackson", "White", "Harris",
  "Clark", "Lewis", "Young", "Walker", "Hall", "Allen", "King", "Wright", "Scott", "Green",
];

const SKILL_LEVELS = ["BEGINNER", "INTERMEDIATE", "ADVANCED"] as const;
const VIBE_TAGS = ["CHILL", "COMPETITIVE", "SOCIAL", "DEEP_TALK"] as const;

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomElement<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomSubset<T>(arr: readonly T[], min: number, max: number): T[] {
  const count = randomInt(min, Math.min(max, arr.length));
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

function generateReliabilityScore(): number {
  const rand = Math.random();
  if (rand < 0.05) return randomInt(10, 39);
  if (rand < 0.15) return randomInt(40, 69);
  return randomInt(70, 100);
}

function getReliabilityBadge(score: number): "GREEN" | "YELLOW" | "RED" {
  if (score >= 70) return "GREEN";
  if (score >= 40) return "YELLOW";
  return "RED";
}

function generatePlanTier(): "FREE" | "PRO" | "MAX" {
  const rand = Math.random();
  if (rand < 0.70) return "FREE";
  if (rand < 0.90) return "PRO";
  return "MAX";
}

function generateAvailability(): Array<{ day: number; startHour: number; endHour: number }> {
  const slots: Array<{ day: number; startHour: number; endHour: number }> = [];
  const numSlots = randomInt(3, 8);
  const usedKeys = new Set<string>();

  for (let i = 0; i < numSlots; i++) {
    const day = randomInt(0, 6);
    const isWeekend = day === 0 || day === 6;
    let startHour: number;
    let endHour: number;

    if (isWeekend) {
      if (Math.random() < 0.5) {
        startHour = randomInt(8, 10);
        endHour = startHour + randomInt(1, 3);
      } else {
        startHour = randomInt(14, 16);
        endHour = startHour + randomInt(1, 3);
      }
    } else {
      if (Math.random() < 0.8) {
        startHour = randomInt(18, 20);
        endHour = startHour + randomInt(1, 2);
      } else {
        startHour = 12;
        endHour = 13;
      }
    }

    const key = `${day}-${startHour}`;
    if (!usedKeys.has(key)) {
      usedKeys.add(key);
      slots.push({ day, startHour, endHour: Math.min(endHour, 22) });
    }
  }
  return slots;
}

function avatarUrl(firstName: string, lastName: string): string {
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(firstName)}+${encodeURIComponent(lastName)}&size=200&background=random`;
}

function getNextDayOfWeek(dayOfWeek: number, fromDate: Date): Date {
  const date = new Date(fromDate);
  const diff = (dayOfWeek - date.getDay() + 7) % 7 || 7;
  date.setDate(date.getDate() + diff);
  return date;
}

async function runSeed() {
  // Clear existing data
  await prisma.photoPost.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.reliabilityLog.deleteMany();
  await prisma.sessionParticipant.deleteMany();
  await prisma.session.deleteMany();
  await prisma.userPreference.deleteMany();
  await prisma.user.deleteMany();
  await prisma.activity.deleteMany();

  // Create activities
  const activities = await Promise.all(
    ACTIVITIES.map((a) =>
      prisma.activity.create({
        data: {
          name: a.name,
          slug: a.slug,
          type: a.type,
          emoji: a.emoji,
          description: a.description,
          minPlayers: a.minPlayers,
          maxPlayers: a.maxPlayers,
          isActive: true,
        },
      })
    )
  );

  // Hash passwords
  const passwordHash = await bcrypt.hash("password123", 12);
  const adminPasswordHash = await bcrypt.hash("Admin123!", 12);

  // Create admin
  await prisma.user.create({
    data: {
      email: "admin@mixmeet.com",
      passwordHash: adminPasswordHash,
      firstName: "Admin",
      lastName: "MixMeet",
      bio: "Platform administrator",
      avatarUrl: avatarUrl("Admin", "MixMeet"),
      planTier: "MAX",
      reliabilityScore: 100,
      reliabilityBadge: "GREEN",
      isAdmin: true,
      isActive: true,
    },
  });

  // Create demo user
  const demoUser = await prisma.user.create({
    data: {
      email: "demo@mixmeet.com",
      passwordHash: passwordHash,
      firstName: "Demo",
      lastName: "User",
      bio: "Hi! I'm a demo user exploring MixMeet.",
      avatarUrl: avatarUrl("Demo", "User"),
      planTier: "PRO",
      reliabilityScore: 85,
      reliabilityBadge: "GREEN",
      isAdmin: false,
      isActive: true,
    },
  });

  // Create 50 users
  const users: string[] = [];
  for (let i = 0; i < 50; i++) {
    const firstName = FIRST_NAMES[i];
    const lastName = LAST_NAMES[i];
    const reliabilityScore = generateReliabilityScore();

    const user = await prisma.user.create({
      data: {
        email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}${i}@mixmeet.com`,
        passwordHash: passwordHash,
        firstName,
        lastName,
        avatarUrl: avatarUrl(firstName, lastName),
        planTier: generatePlanTier(),
        reliabilityScore,
        reliabilityBadge: getReliabilityBadge(reliabilityScore),
        isActive: Math.random() > 0.05,
        lastActiveAt: new Date(Date.now() - randomInt(0, 7 * 24 * 60 * 60 * 1000)),
      },
    });
    users.push(user.id);
  }

  // Create preferences
  let prefCount = 0;
  for (const userId of [demoUser.id, ...users]) {
    const selectedActivities = randomSubset(activities, 2, 5);
    for (const activity of selectedActivities) {
      await prisma.userPreference.create({
        data: {
          userId,
          activityId: activity.id,
          skillLevel: randomElement(SKILL_LEVELS),
          vibeTags: randomSubset(VIBE_TAGS, 1, 3),
          availability: generateAvailability(),
          preferredMinSize: activity.minPlayers,
          preferredMaxSize: Math.min(activity.maxPlayers, randomInt(activity.minPlayers + 1, activity.maxPlayers)),
          isActive: true,
        },
      });
      prefCount++;
    }
  }

  // Create sessions
  const now = new Date();
  const sessionConfigs = [
    { activityIndex: 0, title: "Saturday Morning Tennis", dayOfWeek: 6, hour: 9, state: "CONFIRMED" as const, pCount: 3 },
    { activityIndex: 1, title: "Evening Run @ East Coast", dayOfWeek: 3, hour: 19, state: "FORMING" as const, pCount: 4 },
    { activityIndex: 4, title: "3v3 Basketball Pickup", dayOfWeek: 6, hour: 16, state: "LOCKED" as const, pCount: 6 },
    { activityIndex: 3, title: "Sunday Morning Yoga", dayOfWeek: 0, hour: 9, state: "CONFIRMED" as const, pCount: 6 },
    { activityIndex: 8, title: "Board Game Marathon", dayOfWeek: 0, hour: 14, state: "FORMING" as const, pCount: 4 },
  ];

  const VENUES = [
    { name: "Kallang Tennis Centre", address: "52 Stadium Road, Singapore 397724" },
    { name: "East Coast Park", address: "East Coast Park Service Rd, Singapore" },
    { name: "Singapore Sports Hub", address: "1 Stadium Drive, Singapore 397629" },
    { name: "Bishan Active Park", address: "5 Bishan Street 14, Singapore 579783" },
    { name: "Tiong Bahru CC", address: "5A Boon Tiong Road, Singapore 161005A" },
  ];

  let sessionCount = 0;
  let participantTotal = 0;

  for (const config of sessionConfigs) {
    const activity = activities[config.activityIndex];
    const scheduledAt = getNextDayOfWeek(config.dayOfWeek, now);
    scheduledAt.setHours(config.hour, 0, 0, 0);
    const lockAt = new Date(scheduledAt.getTime() - 6 * 60 * 60 * 1000);
    const venue = randomElement(VENUES);

    const session = await prisma.session.create({
      data: {
        activityId: activity.id,
        state: config.state,
        title: config.title,
        description: `Join us for ${activity.name.toLowerCase()}!`,
        venueName: venue.name,
        venueAddress: venue.address,
        location: venue.address,
        scheduledAt,
        durationMin: 90,
        minParticipants: activity.minPlayers,
        maxParticipants: activity.maxPlayers,
        skillLevel: randomElement(SKILL_LEVELS),
        vibeTags: randomSubset(VIBE_TAGS, 1, 2),
        lockAt,
      },
    });

    // Add participants
    const participantIds = [demoUser.id, ...users.sort(() => Math.random() - 0.5).slice(0, config.pCount - 1)];
    for (const userId of participantIds) {
      await prisma.sessionParticipant.create({
        data: { sessionId: session.id, userId, status: "JOINED" },
      });
      participantTotal++;
    }
    sessionCount++;
  }

  return {
    activities: activities.length,
    users: users.length + 2,
    preferences: prefCount,
    sessions: sessionCount,
    participants: participantTotal,
  };
}

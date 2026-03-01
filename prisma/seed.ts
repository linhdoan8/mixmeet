import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// ============================================================================
// Seed Data Definitions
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

const BIOS = [
  "Love staying active and meeting new people! Always up for a morning run or evening yoga.",
  "Weekend warrior looking for workout buddies. Coffee enthusiast on rest days.",
  "Just moved to Singapore and looking to make friends through sports and activities!",
  "Fitness geek by day, board game nerd by night. Let's do both!",
  "Training for my first marathon - looking for running partners who don't mind a slower pace.",
  "Ex-competitive swimmer now swimming for fun. Also into yoga and meditation.",
  "Looking for tennis partners for weekend doubles. Intermediate level, improving fast!",
  "Social butterfly who loves hosting game nights and potlucks.",
  "Early bird who loves outdoor workouts. The park is my gym!",
  "Casual sports lover. Not the best but always having a good time!",
  "New to boxing, looking for patient sparring partners. Also enjoy basketball.",
  "Tech worker trying to get off the chair more. Beginner at everything but enthusiastic!",
  "Morning yoga, afternoon basketball, evening coffee chats - that's my ideal day.",
  "Competitive but friendly! Love team sports and deep conversations over board games.",
  "Into mindful movement and deep talks. Yoga and coffee chats are my thing.",
  "Basketball player since uni. Also trying to pick up swimming. Let's hang!",
  "Introvert who's working on being more social. Activities help break the ice!",
  "Active lifestyle advocate. Running, swimming, HIIT - I'm game for anything.",
  "Love the outdoors. Park workouts and running are my favourites.",
  "Foodie who exercises to eat more. Let's work out then grab dinner!",
  null, null, null, null, null, // some users without bios
];

const VIBE_TAGS = ["CHILL", "COMPETITIVE", "SOCIAL", "DEEP_TALK"] as const;
const SKILL_LEVELS = ["BEGINNER", "INTERMEDIATE", "ADVANCED"] as const;

const VENUES_SG = [
  { name: "ActiveSG Gym @ Jurong", address: "21 Jurong East St 31, Singapore 609517" },
  { name: "Kallang Tennis Centre", address: "52 Stadium Road, Singapore 397724" },
  { name: "Singapore Sports Hub", address: "1 Stadium Drive, Singapore 397629" },
  { name: "East Coast Park", address: "East Coast Park Service Rd, Singapore" },
  { name: "Bishan Active Park", address: "5 Bishan Street 14, Singapore 579783" },
  { name: "Tiong Bahru CC", address: "5A Boon Tiong Road, Singapore 161005A" },
  { name: "The Coffee Academics", address: "6 Scotts Rd, #03-15, Singapore 228209" },
  { name: "Common Man Coffee Roasters", address: "22 Martin Rd, #01-00, Singapore 239058" },
];

// ============================================================================
// Helper Functions
// ============================================================================

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomElement<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomSubset<T>(arr: T[], min: number, max: number): T[] {
  const count = randomInt(min, Math.min(max, arr.length));
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

function generateReliabilityScore(): number {
  const rand = Math.random();
  if (rand < 0.05) return randomInt(10, 39);       // 5% RED
  if (rand < 0.15) return randomInt(40, 69);        // 10% YELLOW
  return randomInt(70, 100);                         // 85% GREEN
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

  const usedDays = new Set<string>();

  for (let i = 0; i < numSlots; i++) {
    const day = randomInt(0, 6); // 0=Sunday, 6=Saturday
    const isWeekend = day === 0 || day === 6;

    let startHour: number;
    let endHour: number;

    if (isWeekend) {
      // Weekends: morning sessions (8-12) or afternoon (14-18)
      if (Math.random() < 0.5) {
        startHour = randomInt(8, 10);
        endHour = startHour + randomInt(1, 3);
      } else {
        startHour = randomInt(14, 16);
        endHour = startHour + randomInt(1, 3);
      }
    } else {
      // Weekdays: evening sessions (18-21) mostly, occasional lunch (12-13)
      if (Math.random() < 0.8) {
        startHour = randomInt(18, 20);
        endHour = startHour + randomInt(1, 2);
      } else {
        startHour = 12;
        endHour = 13;
      }
    }

    const key = `${day}-${startHour}`;
    if (!usedDays.has(key)) {
      usedDays.add(key);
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

// ============================================================================
// Main Seed Function
// ============================================================================

async function main() {
  console.log("Seeding MixMeet database...\n");

  // ------ Delete existing data (order matters for FK constraints) ------
  console.log("Clearing existing data...");
  await prisma.photoPost.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.reliabilityLog.deleteMany();
  await prisma.sessionParticipant.deleteMany();
  await prisma.session.deleteMany();
  await prisma.userPreference.deleteMany();
  await prisma.user.deleteMany();
  await prisma.activity.deleteMany();
  console.log("Existing data cleared.\n");

  // ------ Create Activities ------
  console.log("Creating activities...");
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
  console.log(`  Created ${activities.length} activities.\n`);

  // ------ Hash password once (shared across all seed users) ------
  const passwordHash = await bcrypt.hash("password123", 12);
  const adminPasswordHash = await bcrypt.hash("Admin123!", 12);

  // ------ Create Admin User ------
  console.log("Creating admin user...");
  const adminUser = await prisma.user.create({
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
  console.log(`  Admin: ${adminUser.email}\n`);

  // ------ Create Demo User ------
  console.log("Creating demo user...");
  const demoUser = await prisma.user.create({
    data: {
      email: "demo@mixmeet.com",
      passwordHash: passwordHash,
      firstName: "Demo",
      lastName: "User",
      bio: "Hi! I'm a demo user. I love trying new activities and meeting interesting people in Singapore.",
      avatarUrl: avatarUrl("Demo", "User"),
      planTier: "PRO",
      reliabilityScore: 85,
      reliabilityBadge: "GREEN",
      isAdmin: false,
      isActive: true,
    },
  });
  console.log(`  Demo: ${demoUser.email}\n`);

  // ------ Create 50 Fake Users ------
  console.log("Creating 50 fake users...");
  const users: Array<{ id: string; firstName: string; lastName: string }> = [];

  for (let i = 0; i < 50; i++) {
    const firstName = FIRST_NAMES[i];
    const lastName = LAST_NAMES[i];
    const reliabilityScore = generateReliabilityScore();
    const bio = BIOS[i % BIOS.length];

    const user = await prisma.user.create({
      data: {
        email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}${i}@mixmeet.com`,
        passwordHash: passwordHash,
        firstName,
        lastName,
        bio,
        avatarUrl: avatarUrl(firstName, lastName),
        planTier: generatePlanTier(),
        reliabilityScore,
        reliabilityBadge: getReliabilityBadge(reliabilityScore),
        isAdmin: false,
        isActive: Math.random() > 0.05, // 95% active
        lastActiveAt: new Date(Date.now() - randomInt(0, 7 * 24 * 60 * 60 * 1000)), // last 7 days
      },
    });
    users.push({ id: user.id, firstName, lastName });
  }
  console.log(`  Created ${users.length} users.\n`);

  // ------ Create User Preferences ------
  console.log("Creating user preferences...");
  const allUsers = [
    { id: demoUser.id, firstName: "Demo", lastName: "User" },
    ...users,
  ];
  let prefCount = 0;

  for (const user of allUsers) {
    const selectedActivities = randomSubset(activities, 2, 5);
    for (const activity of selectedActivities) {
      const vibeTags = randomSubset([...VIBE_TAGS], 1, 3);
      await prisma.userPreference.create({
        data: {
          userId: user.id,
          activityId: activity.id,
          skillLevel: randomElement([...SKILL_LEVELS]),
          vibeTags: vibeTags,
          availability: generateAvailability(),
          preferredMinSize: activity.minPlayers,
          preferredMaxSize: Math.min(activity.maxPlayers, randomInt(activity.minPlayers + 1, activity.maxPlayers)),
          isActive: true,
        },
      });
      prefCount++;
    }
  }
  console.log(`  Created ${prefCount} user preferences.\n`);

  // ------ Create Sessions for the Current Week ------
  console.log("Creating sessions...");
  const now = new Date();
  const sessionConfigs = [
    { activityIndex: 0, title: "Saturday Morning Tennis", dayOfWeek: 6, hour: 9, state: "CONFIRMED" as const, participantCount: 3 },
    { activityIndex: 1, title: "Evening Run @ East Coast", dayOfWeek: 3, hour: 19, state: "FORMING" as const, participantCount: 4 },
    { activityIndex: 2, title: "Boxing Sparring Session", dayOfWeek: 5, hour: 18, state: "FORMING" as const, participantCount: 2 },
    { activityIndex: 3, title: "Sunday Morning Yoga Flow", dayOfWeek: 0, hour: 9, state: "CONFIRMED" as const, participantCount: 6 },
    { activityIndex: 4, title: "3v3 Basketball Pickup", dayOfWeek: 6, hour: 16, state: "LOCKED" as const, participantCount: 6 },
    { activityIndex: 5, title: "Coffee & Conversations", dayOfWeek: 4, hour: 11, state: "FORMING" as const, participantCount: 2 },
    { activityIndex: 6, title: "Friday Night House Party", dayOfWeek: 5, hour: 20, state: "CONFIRMED" as const, participantCount: 8 },
    { activityIndex: 7, title: "Sunrise Park Workout", dayOfWeek: 6, hour: 7, state: "FORMING" as const, participantCount: 3 },
    { activityIndex: 8, title: "Board Game Marathon", dayOfWeek: 0, hour: 14, state: "CONFIRMED" as const, participantCount: 5 },
    { activityIndex: 9, title: "Pool Laps & Chill", dayOfWeek: 6, hour: 10, state: "FORMING" as const, participantCount: 2 },
  ];

  const createdSessions: Array<{ id: string; participantCount: number }> = [];

  for (const config of sessionConfigs) {
    const activity = activities[config.activityIndex];
    const scheduledAt = getNextDayOfWeek(config.dayOfWeek, now);
    scheduledAt.setHours(config.hour, 0, 0, 0);

    const lockAt = new Date(scheduledAt.getTime() - 6 * 60 * 60 * 1000); // 6 hours before
    const venue = randomElement(VENUES_SG);

    const session = await prisma.session.create({
      data: {
        activityId: activity.id,
        state: config.state,
        title: config.title,
        description: `Join us for ${activity.name.toLowerCase()}! All levels welcome.`,
        venueName: activity.type === "PUBLIC" ? undefined : venue.name,
        venueAddress: activity.type === "PUBLIC" ? undefined : venue.address,
        location: activity.type === "PUBLIC" ? "East Coast Park, Singapore" : venue.address,
        scheduledAt,
        durationMin: randomElement([60, 90, 120]),
        minParticipants: activity.minPlayers,
        maxParticipants: activity.maxPlayers,
        skillLevel: randomElement([...SKILL_LEVELS]),
        vibeTags: randomSubset([...VIBE_TAGS], 1, 2),
        lockAt,
      },
    });

    createdSessions.push({ id: session.id, participantCount: config.participantCount });
  }
  console.log(`  Created ${createdSessions.length} sessions.\n`);

  // ------ Assign Participants to Sessions ------
  console.log("Assigning participants to sessions...");
  let participantCount = 0;

  for (const session of createdSessions) {
    // Pick random users for this session, always include demo user in first 3 sessions
    const sessionIndex = createdSessions.indexOf(session);
    const selectedUsers: string[] = [];

    if (sessionIndex < 3) {
      selectedUsers.push(demoUser.id);
    }

    const remaining = session.participantCount - selectedUsers.length;
    const shuffledUsers = [...users].sort(() => Math.random() - 0.5);
    for (let i = 0; i < remaining && i < shuffledUsers.length; i++) {
      if (!selectedUsers.includes(shuffledUsers[i].id)) {
        selectedUsers.push(shuffledUsers[i].id);
      }
    }

    for (const userId of selectedUsers) {
      await prisma.sessionParticipant.create({
        data: {
          sessionId: session.id,
          userId,
          status: "JOINED",
        },
      });
      participantCount++;
    }
  }
  console.log(`  Assigned ${participantCount} participants.\n`);

  // ------ Create Notifications for Demo User ------
  console.log("Creating notifications for demo user...");
  const notificationData = [
    {
      type: "SESSION_CONFIRMED" as const,
      title: "Session Confirmed!",
      body: "Your Saturday Morning Tennis session has enough participants and is confirmed.",
      isRead: false,
    },
    {
      type: "REMINDER_24H" as const,
      title: "Session Tomorrow",
      body: "Reminder: Evening Run @ East Coast is happening tomorrow at 7:00 PM.",
      isRead: false,
    },
    {
      type: "GENERAL" as const,
      title: "Welcome to MixMeet!",
      body: "Set up your activity preferences to start getting matched with sessions.",
      isRead: true,
    },
    {
      type: "SESSION_COMPLETED" as const,
      title: "How was your session?",
      body: "Your Yoga Flow session has been marked as completed. Rate your experience!",
      isRead: true,
    },
    {
      type: "PROMOTED_FROM_WAITLIST" as const,
      title: "You're in!",
      body: "A spot opened up in the Board Game Marathon. You've been moved from the waitlist!",
      isRead: false,
    },
  ];

  for (const notif of notificationData) {
    await prisma.notification.create({
      data: {
        userId: demoUser.id,
        type: notif.type,
        title: notif.title,
        body: notif.body,
        isRead: notif.isRead,
        createdAt: new Date(Date.now() - randomInt(0, 3 * 24 * 60 * 60 * 1000)),
      },
    });
  }
  console.log(`  Created ${notificationData.length} notifications.\n`);

  // ------ Create Photo Posts ------
  console.log("Creating photo posts...");
  const photoUsers = randomSubset(users, 5, 8);
  const captions = [
    "Great session today! Thanks everyone who showed up",
    "Morning workout done! Who's joining next time?",
    "Post-game coffee with the crew",
    "New PB on the 5k run today!",
    "Board game night was epic. Settlers of Catan champion!",
    "Boxing class was intense but so worth it",
    "Beautiful sunrise yoga at the park",
    "The squad after basketball pickup",
  ];

  for (let i = 0; i < photoUsers.length; i++) {
    await prisma.photoPost.create({
      data: {
        userId: photoUsers[i].id,
        imageUrl: `https://picsum.photos/seed/mixmeet${i}/600/400`,
        caption: captions[i % captions.length],
        createdAt: new Date(Date.now() - randomInt(0, 14 * 24 * 60 * 60 * 1000)),
      },
    });
  }
  console.log(`  Created ${photoUsers.length} photo posts.\n`);

  // ------ Create some reliability logs ------
  console.log("Creating reliability logs...");
  let logCount = 0;
  const events = [
    { event: "ATTENDED", delta: 2 },
    { event: "ATTENDED", delta: 2 },
    { event: "ATTENDED", delta: 2 },
    { event: "CANCELED_EARLY", delta: -3 },
    { event: "CANCELED_LATE", delta: -10 },
    { event: "NO_SHOW", delta: -15 },
  ];

  for (const user of randomSubset(users, 10, 20)) {
    const numLogs = randomInt(1, 4);
    let currentScore = 80; // approximate starting score

    for (let i = 0; i < numLogs; i++) {
      const ev = randomElement(events);
      currentScore = Math.max(0, Math.min(100, currentScore + ev.delta));

      await prisma.reliabilityLog.create({
        data: {
          userId: user.id,
          event: ev.event,
          delta: ev.delta,
          newScore: currentScore,
          createdAt: new Date(Date.now() - randomInt(0, 30 * 24 * 60 * 60 * 1000)),
        },
      });
      logCount++;
    }
  }
  console.log(`  Created ${logCount} reliability logs.\n`);

  // ------ Summary ------
  console.log("============================================");
  console.log("Seed complete!");
  console.log("============================================");
  console.log(`  Activities:    ${activities.length}`);
  console.log(`  Users:         ${users.length + 2} (50 + admin + demo)`);
  console.log(`  Preferences:   ${prefCount}`);
  console.log(`  Sessions:      ${createdSessions.length}`);
  console.log(`  Participants:  ${participantCount}`);
  console.log(`  Notifications: ${notificationData.length}`);
  console.log(`  Photo Posts:   ${photoUsers.length}`);
  console.log(`  Rel. Logs:     ${logCount}`);
  console.log("");
  console.log("Login credentials:");
  console.log("  Admin: admin@mixmeet.com / Admin123!");
  console.log("  Demo:  demo@mixmeet.com  / password123");
  console.log("  Users: <firstname>.<lastname><n>@mixmeet.com / password123");
  console.log("============================================\n");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error("Seed failed:", e);
    await prisma.$disconnect();
    process.exit(1);
  });

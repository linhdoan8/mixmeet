import prisma from "@/lib/prisma";
import {
  type Activity,
  type UserPreference,
  type User,
  SkillLevel,
  VibeTag,
  SessionState,
  ParticipantStatus,
} from "@prisma/client";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** A single availability slot as stored in UserPreference.availability JSON */
interface AvailabilitySlot {
  day: number; // 0 = Sunday, 6 = Saturday
  startHour: number; // 0-23
  endHour: number; // 0-23
}

/** A preference row enriched with its owning user */
type PrefWithUser = UserPreference & { user: User };

/** Overlapping time window shared by a group of users */
interface OverlapSlot {
  day: number;
  startHour: number;
  endHour: number;
}

/** A proposed group of participants for a single session */
interface ProposedGroup {
  preferences: PrefWithUser[];
  slot: OverlapSlot;
  skillLevel: SkillLevel;
  vibeTags: VibeTag[];
}

/** Summary returned after generation */
export interface GeneratedSessionSummary {
  sessionId: string;
  activityName: string;
  scheduledAt: Date;
  participantCount: number;
  skillLevel: SkillLevel | null;
  vibeTags: VibeTag[];
  state: SessionState;
}

// ---------------------------------------------------------------------------
// Skill-level compatibility
// ---------------------------------------------------------------------------

const SKILL_ORDER: Record<SkillLevel, number> = {
  BEGINNER: 0,
  INTERMEDIATE: 1,
  ADVANCED: 2,
};

/**
 * Returns true when two skill levels are close enough to be grouped.
 * BEGINNER + INTERMEDIATE = OK, BEGINNER + ADVANCED = avoid.
 */
function skillsCompatible(a: SkillLevel, b: SkillLevel): boolean {
  return Math.abs(SKILL_ORDER[a] - SKILL_ORDER[b]) <= 1;
}

// ---------------------------------------------------------------------------
// Availability helpers
// ---------------------------------------------------------------------------

function parseAvailability(pref: UserPreference): AvailabilitySlot[] {
  try {
    const raw = pref.availability as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (s: unknown): s is AvailabilitySlot =>
        typeof s === "object" &&
        s !== null &&
        typeof (s as AvailabilitySlot).day === "number" &&
        typeof (s as AvailabilitySlot).startHour === "number" &&
        typeof (s as AvailabilitySlot).endHour === "number"
    );
  } catch {
    return [];
  }
}

/**
 * Given a set of preferences, find all time windows where at least `minCount`
 * users overlap for >= 1 hour.  Returns deduplicated slot objects.
 */
export function findOverlappingSlots(
  preferences: UserPreference[],
  minCount: number = 2
): OverlapSlot[] {
  // Build a map:  day -> array of { startHour, endHour, prefIndex }
  const dayMap = new Map<
    number,
    { startHour: number; endHour: number; prefIdx: number }[]
  >();

  preferences.forEach((pref, idx) => {
    for (const slot of parseAvailability(pref)) {
      if (slot.endHour <= slot.startHour) continue; // invalid
      const arr = dayMap.get(slot.day) ?? [];
      arr.push({ startHour: slot.startHour, endHour: slot.endHour, prefIdx: idx });
      dayMap.set(slot.day, arr);
    }
  });

  const overlaps: OverlapSlot[] = [];

  const dayEntries = Array.from(dayMap.entries());
  for (const [day, slots] of dayEntries) {
    if (slots.length < minCount) continue;

    // Sweep-line: bucket by hour and find contiguous blocks with enough users
    const hourCounts = new Int32Array(24);
    for (const s of slots) {
      for (let h = s.startHour; h < s.endHour; h++) {
        hourCounts[h]++;
      }
    }

    let blockStart = -1;
    for (let h = 0; h < 24; h++) {
      if (hourCounts[h] >= minCount) {
        if (blockStart === -1) blockStart = h;
      } else {
        if (blockStart !== -1) {
          overlaps.push({ day, startHour: blockStart, endHour: h });
          blockStart = -1;
        }
      }
    }
    if (blockStart !== -1) {
      overlaps.push({ day, startHour: blockStart, endHour: 24 });
    }
  }

  return overlaps;
}

/**
 * Convert an abstract { day, startHour } to a concrete Date for the given week.
 * `weekStart` must be a Monday (or whatever the caller considers the start).
 * We pick the midpoint of the overlap window as the session time.
 */
export function selectTimeSlot(
  weekStart: Date,
  day: number,
  startHour: number,
  endHour: number
): Date {
  // weekStart is Monday = day 1 in JS (0=Sun).  Map: day 0 => offset 6 (next Sunday),
  // day 1 => offset 0, day 2 => offset 1, ...
  const mondayDayNum = 1;
  let dayOffset = day - mondayDayNum;
  if (dayOffset < 0) dayOffset += 7; // Sunday wraps to end of week

  const midHour = Math.floor((startHour + endHour) / 2);

  const d = new Date(weekStart);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(midHour, 0, 0, 0);
  return d;
}

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

/**
 * Score how well two user-preferences match for an activity.
 * Range: 0 (terrible) to 100 (perfect).
 */
export function scoreMatch(prefA: PrefWithUser, prefB: PrefWithUser): number {
  let score = 0;

  // Skill compatibility (0 or 30)
  if (prefA.skillLevel === prefB.skillLevel) {
    score += 30;
  } else if (skillsCompatible(prefA.skillLevel, prefB.skillLevel)) {
    score += 15;
  }

  // Vibe tag overlap (up to 40)
  const vibesA = new Set(prefA.vibeTags);
  const vibesB = new Set(prefB.vibeTags);
  let vibeOverlap = 0;
  const vibesAArray = Array.from(vibesA);
  for (const v of vibesAArray) {
    if (vibesB.has(v)) vibeOverlap++;
  }
  const maxVibes = Math.max(vibesA.size, vibesB.size, 1);
  score += Math.round((vibeOverlap / maxVibes) * 40);

  // Reliability bonus (up to 30) -- average of both users' scores
  const avgReliability = (prefA.user.reliabilityScore + prefB.user.reliabilityScore) / 2;
  score += Math.round((avgReliability / 100) * 30);

  return Math.min(score, 100);
}

// ---------------------------------------------------------------------------
// Group formation
// ---------------------------------------------------------------------------

/**
 * Fisher-Yates shuffle (in-place).
 */
function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Given a list of preferences (with user data) that all share an overlapping
 * slot for an activity, form groups respecting min/max, skill, and vibe.
 */
export function formGroups(
  prefs: PrefWithUser[],
  activity: Activity,
  slot: OverlapSlot
): ProposedGroup[] {
  if (prefs.length < activity.minPlayers) return [];

  // --- Step 1: bucket by skill level -----------------------------------------
  const buckets = new Map<SkillLevel, PrefWithUser[]>();
  for (const p of prefs) {
    const arr = buckets.get(p.skillLevel) ?? [];
    arr.push(p);
    buckets.set(p.skillLevel, arr);
  }

  // Within each bucket sort by reliability (desc) then shuffle within tiers
  // to add randomness while still biasing toward higher reliability.
  const bucketValues = Array.from(buckets.values());
  for (const bucket of bucketValues) {
    // Sort descending by reliability
    bucket.sort(
      (a: PrefWithUser, b: PrefWithUser) =>
        b.user.reliabilityScore - a.user.reliabilityScore
    );

    // Shuffle within reliability tiers (groups of ~same score +/- 5)
    shuffleWithinTiers(bucket);
  }

  // --- Step 2: try to form groups from single-skill buckets ------------------
  const groups: ProposedGroup[] = [];

  const bucketEntries = Array.from(buckets.entries());
  for (const [skill, bucket] of bucketEntries) {
    while (bucket.length >= activity.minPlayers) {
      const size = Math.min(bucket.length, activity.maxPlayers);
      const group = bucket.splice(0, size);
      groups.push({
        preferences: group,
        slot,
        skillLevel: skill,
        vibeTags: dominantVibes(group),
      });
    }
  }

  // --- Step 3: merge leftover compatible buckets ----------------------------
  const leftover: PrefWithUser[] = [];
  const remainingBuckets = Array.from(buckets.values());
  for (const bucket of remainingBuckets) {
    leftover.push(...bucket);
  }

  if (leftover.length >= activity.minPlayers) {
    // Sort leftovers by skill order so compatible users are adjacent
    leftover.sort(
      (a, b) => SKILL_ORDER[a.skillLevel] - SKILL_ORDER[b.skillLevel]
    );

    // Greedily form compatible groups from leftovers
    let start = 0;
    while (start < leftover.length) {
      const groupMembers: PrefWithUser[] = [leftover[start]];
      let i = start + 1;

      while (
        i < leftover.length &&
        groupMembers.length < activity.maxPlayers
      ) {
        // Check compatibility with first member in group (anchor skill)
        if (skillsCompatible(leftover[start].skillLevel, leftover[i].skillLevel)) {
          groupMembers.push(leftover[i]);
          i++;
        } else {
          break;
        }
      }

      if (groupMembers.length >= activity.minPlayers) {
        // Determine the majority skill level for the session label
        const skillCounts = new Map<SkillLevel, number>();
        for (const m of groupMembers) {
          skillCounts.set(m.skillLevel, (skillCounts.get(m.skillLevel) ?? 0) + 1);
        }
        let majoritySkill = groupMembers[0].skillLevel;
        let maxCount = 0;
        const skillEntries = Array.from(skillCounts.entries());
        for (const [sk, cnt] of skillEntries) {
          if (cnt > maxCount) {
            maxCount = cnt;
            majoritySkill = sk;
          }
        }

        groups.push({
          preferences: groupMembers,
          slot,
          skillLevel: majoritySkill,
          vibeTags: dominantVibes(groupMembers),
        });
      }
      start = i;
    }
  }

  return groups;
}

/**
 * Shuffle users who have similar reliability scores (+/- 5 points)
 * while keeping higher-reliability users roughly first.
 */
function shuffleWithinTiers(arr: PrefWithUser[]): void {
  const TIER_SIZE = 5;
  let i = 0;
  while (i < arr.length) {
    let j = i;
    while (
      j < arr.length &&
      arr[i].user.reliabilityScore - arr[j].user.reliabilityScore <= TIER_SIZE
    ) {
      j++;
    }
    // Shuffle [i, j)
    const sub = arr.slice(i, j);
    shuffle(sub);
    for (let k = 0; k < sub.length; k++) {
      arr[i + k] = sub[k];
    }
    i = j;
  }
}

/**
 * Return the most common vibe tags from a group of preferences.
 */
function dominantVibes(prefs: PrefWithUser[]): VibeTag[] {
  const counts = new Map<VibeTag, number>();
  for (const p of prefs) {
    for (const v of p.vibeTags) {
      counts.set(v, (counts.get(v) ?? 0) + 1);
    }
  }
  if (counts.size === 0) return [];

  // Return vibes that appear in >= 50% of participants (at least 1)
  const threshold = Math.max(1, Math.floor(prefs.length / 2));
  const result: VibeTag[] = [];
  const countEntries = Array.from(counts.entries());
  for (const [vibe, count] of countEntries) {
    if (count >= threshold) result.push(vibe);
  }
  // If nothing passes threshold, return the top one
  if (result.length === 0) {
    const sorted = countEntries.sort((a, b) => b[1] - a[1]);
    result.push(sorted[0][0]);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Main entry: generate weekly sessions
// ---------------------------------------------------------------------------

/**
 * Generate sessions for the week starting at `weekStart` (should be a Monday).
 *
 * Algorithm:
 * 1. Fetch all active activities.
 * 2. For each activity, fetch active user preferences with their user data.
 * 3. Find overlapping availability slots among those users.
 * 4. For each overlap slot, form groups respecting skill/vibe/reliability.
 * 5. Persist sessions and participants.
 * 6. Cap each user at 3 sessions/week to avoid over-scheduling.
 */
export async function generateWeeklySessions(
  weekStart: Date
): Promise<GeneratedSessionSummary[]> {
  console.log(
    `[matching] Generating sessions for week starting ${weekStart.toISOString()}`
  );

  // Track how many sessions each user has been assigned this run
  const userSessionCount = new Map<string, number>();
  const MAX_SESSIONS_PER_USER = 3;

  const activities = await prisma.activity.findMany({
    where: { isActive: true },
  });

  console.log(`[matching] Found ${activities.length} active activities`);

  const results: GeneratedSessionSummary[] = [];

  for (const activity of activities) {
    console.log(`[matching] Processing activity: ${activity.name}`);

    // Fetch preferences for this activity (active users only)
    const prefs = await prisma.userPreference.findMany({
      where: {
        activityId: activity.id,
        isActive: true,
        user: { isActive: true },
      },
      include: { user: true },
    });

    if (prefs.length < activity.minPlayers) {
      console.log(
        `[matching] Skipping ${activity.name}: only ${prefs.length} users (need ${activity.minPlayers})`
      );
      continue;
    }

    // Find overlapping time slots
    const overlaps = findOverlappingSlots(prefs, activity.minPlayers);

    if (overlaps.length === 0) {
      console.log(
        `[matching] No overlapping slots found for ${activity.name}`
      );
      continue;
    }

    console.log(
      `[matching] Found ${overlaps.length} overlap slots for ${activity.name}`
    );

    for (const slot of overlaps) {
      // Filter to only users available in THIS specific slot
      const availablePrefs = prefs.filter((pref) => {
        const avail = parseAvailability(pref);
        return avail.some(
          (a) =>
            a.day === slot.day &&
            a.startHour <= slot.startHour &&
            a.endHour >= slot.endHour
        );
      });

      // Further filter: skip users who already have MAX_SESSIONS_PER_USER
      const eligiblePrefs = availablePrefs.filter(
        (p) => (userSessionCount.get(p.userId) ?? 0) < MAX_SESSIONS_PER_USER
      );

      if (eligiblePrefs.length < activity.minPlayers) continue;

      const groups = formGroups(eligiblePrefs, activity, slot);

      for (const group of groups) {
        // Final cap check for each participant
        const finalParticipants = group.preferences.filter(
          (p) =>
            (userSessionCount.get(p.userId) ?? 0) < MAX_SESSIONS_PER_USER
        );

        if (finalParticipants.length < activity.minPlayers) continue;

        const scheduledAt = selectTimeSlot(
          weekStart,
          slot.day,
          slot.startHour,
          slot.endHour
        );
        const lockAt = new Date(scheduledAt.getTime() - 6 * 60 * 60 * 1000);

        // Determine initial state
        const state =
          finalParticipants.length >= activity.minPlayers
            ? SessionState.CONFIRMED
            : SessionState.FORMING;

        // Create session + participants in a transaction
        const session = await prisma.$transaction(async (tx) => {
          const sess = await tx.session.create({
            data: {
              activityId: activity.id,
              state,
              title: `${activity.name} - ${activity.emoji}`,
              scheduledAt,
              lockAt,
              durationMin: 60,
              minParticipants: activity.minPlayers,
              maxParticipants: activity.maxPlayers,
              skillLevel: group.skillLevel,
              vibeTags: group.vibeTags,
            },
          });

          // Add participants (up to maxPlayers joined, rest waitlisted)
          const joined = finalParticipants.slice(0, activity.maxPlayers);
          const waitlisted = finalParticipants.slice(activity.maxPlayers);

          for (const p of joined) {
            await tx.sessionParticipant.create({
              data: {
                sessionId: sess.id,
                userId: p.userId,
                status: ParticipantStatus.JOINED,
              },
            });
          }

          for (let w = 0; w < waitlisted.length; w++) {
            await tx.sessionParticipant.create({
              data: {
                sessionId: sess.id,
                userId: waitlisted[w].userId,
                status: ParticipantStatus.WAITLISTED,
                position: w + 1,
              },
            });
          }

          return sess;
        });

        // Update user session counts
        for (const p of finalParticipants.slice(0, activity.maxPlayers)) {
          userSessionCount.set(
            p.userId,
            (userSessionCount.get(p.userId) ?? 0) + 1
          );
        }

        console.log(
          `[matching] Created session ${session.id} for ${activity.name} ` +
            `(${finalParticipants.length} participants, state=${state}, ` +
            `scheduled=${scheduledAt.toISOString()})`
        );

        results.push({
          sessionId: session.id,
          activityName: activity.name,
          scheduledAt,
          participantCount: Math.min(
            finalParticipants.length,
            activity.maxPlayers
          ),
          skillLevel: group.skillLevel,
          vibeTags: group.vibeTags,
          state,
        });
      }
    }
  }

  console.log(
    `[matching] Generation complete. Created ${results.length} sessions.`
  );
  return results;
}

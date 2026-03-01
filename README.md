# MixMeet

**Meet people through activities, not profiles.**

MixMeet is an activity-based social matching app. Users choose weekly preferences (activities + available time slots), and the system forms groups for sessions. No swiping, no endless browsing — just real activities with matched people.

## Features

- **Smart Matching** — Groups formed by availability, skill level, vibe, and reliability
- **Session Lifecycle** — FORMING → CONFIRMED → LOCKED → COMPLETED/CANCELED
- **Cancellation Model** — Quota-based (Free: 3/mo, Pro: 8/mo, Max: unlimited)
- **Reliability Score** — 0-100 with Green/Yellow/Red badges
- **Waitlist** — Auto-promote when spots open, prioritize reliable users
- **Activity Types** — Venue-based, Public, and Host-based
- **Profiles** — Photo posts, bio, attendance history

## Tech Stack

- **Frontend:** Next.js 14 (App Router), TypeScript, TailwindCSS, Framer Motion
- **Backend:** Next.js API Routes, Prisma ORM
- **Database:** PostgreSQL
- **Auth:** JWT (email + password)

## Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL (local or via Docker)

### Setup

```bash
npm install
cp .env.example .env
# Edit .env with your database URL

npx prisma migrate dev
npx prisma db seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### Demo Accounts

| Account | Email | Password |
|---------|-------|----------|
| Demo User | demo@mixmeet.com | password123 |
| Admin | admin@mixmeet.com | Admin123! |

### Key Scripts

```bash
npm run dev          # Start dev server
npm run build        # Production build
npx prisma studio    # Database GUI
npx prisma db seed   # Seed database
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret for JWT token signing |
| `NEXTAUTH_SECRET` | NextAuth secret |

## Architecture

```
src/
├── app/
│   ├── (auth)/          # Login, Signup
│   ├── (main)/          # Authenticated app shell
│   │   ├── home/        # "Your Week" - proposed sessions
│   │   ├── sessions/    # Session details
│   │   ├── profile/     # User profiles
│   │   ├── notifications/
│   │   ├── onboarding/  # Activity + availability setup
│   │   └── settings/
│   ├── admin/           # Admin dashboard
│   └── api/             # API routes
├── components/          # Reusable UI components
├── hooks/               # Custom React hooks
└── lib/                 # Utilities (prisma, auth, matching)
```

## Matching Algorithm

1. Filter users by overlapping availability for each activity
2. Group by skill level (avoid extreme mismatches)
3. Balance vibe tags for compatibility
4. Bias toward higher reliability scores
5. Add randomness to prevent repetitive groups

## Session States

```
FORMING → CONFIRMED (min reached) → LOCKED (6h before) → COMPLETED
                                                        → CANCELED
```

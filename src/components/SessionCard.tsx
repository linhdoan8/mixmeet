"use client";

import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Clock, Users, Lock } from "lucide-react";
import { clsx } from "clsx";
import StatusBadge from "./StatusBadge";
import { format, formatDistanceToNow, isPast } from "date-fns";

type SessionState =
  | "FORMING"
  | "CONFIRMED"
  | "LOCKED"
  | "COMPLETED"
  | "CANCELED";

interface SessionActivity {
  name: string;
  emoji: string;
}

interface SessionCardProps {
  id: string;
  activity: SessionActivity;
  state: SessionState;
  scheduledAt: string;
  lockAt: string;
  minParticipants: number;
  maxParticipants: number;
  participantCount: number;
  title?: string | null;
  venueName?: string | null;
  className?: string;
}

export default function SessionCard({
  id,
  activity,
  state,
  scheduledAt,
  lockAt,
  minParticipants,
  maxParticipants,
  participantCount,
  title,
  venueName,
  className,
}: SessionCardProps) {
  const router = useRouter();
  const date = new Date(scheduledAt);
  const lockDate = new Date(lockAt);
  const isLockPast = isPast(lockDate);
  const minReached = participantCount >= minParticipants;
  const progress = Math.min(participantCount / maxParticipants, 1);
  const neededMore = Math.max(minParticipants - participantCount, 0);

  return (
    <motion.button
      onClick={() => router.push(`/sessions/${id}`)}
      className={clsx(
        "card w-full text-left tap-target transition-all hover:border-slate-600",
        className
      )}
      whileTap={{ scale: 0.98 }}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <span className="text-2xl">{activity.emoji}</span>
          <div>
            <h3 className="text-sm font-semibold text-white leading-tight">
              {title || activity.name}
            </h3>
            {venueName && (
              <p className="text-[11px] text-slate-400 mt-0.5">{venueName}</p>
            )}
          </div>
        </div>
        <StatusBadge status={state} size="sm" />
      </div>

      {/* Date/time */}
      <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-3">
        <Clock className="w-3.5 h-3.5" />
        <span>
          {format(date, "EEE, MMM d")} at {format(date, "h:mm a")}
        </span>
      </div>

      {/* Participant progress */}
      <div className="mb-2">
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="flex items-center gap-1 text-slate-300">
            <Users className="w-3.5 h-3.5" />
            {participantCount}/{maxParticipants} joined
          </span>
          {minReached ? (
            <span className="text-emerald-400 font-medium text-[11px]">
              Min reached
            </span>
          ) : (
            <span className="text-yellow-400 font-medium text-[11px]">
              {neededMore} more needed
            </span>
          )}
        </div>
        <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
          <motion.div
            className={clsx(
              "h-full rounded-full",
              minReached
                ? "bg-gradient-to-r from-emerald-500 to-emerald-400"
                : "bg-gradient-to-r from-yellow-500 to-yellow-400"
            )}
            initial={{ width: 0 }}
            animate={{ width: `${progress * 100}%` }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          />
        </div>
      </div>

      {/* Lock countdown */}
      {(state === "FORMING" || state === "CONFIRMED") && !isLockPast && (
        <div className="flex items-center gap-1 text-[11px] text-slate-500 mt-2">
          <Lock className="w-3 h-3" />
          <span>
            Locks{" "}
            {formatDistanceToNow(lockDate, { addSuffix: true })}
          </span>
        </div>
      )}
    </motion.button>
  );
}

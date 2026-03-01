"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Clock,
  MapPin,
  Users,
  Lock,
  Loader2,
  AlertTriangle,
  CheckCircle,
  UserPlus,
  LogOut,
} from "lucide-react";
import { format, formatDistanceToNow, isPast } from "date-fns";
import toast from "react-hot-toast";
import api from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import StatusBadge from "@/components/StatusBadge";

type SessionState =
  | "FORMING"
  | "CONFIRMED"
  | "LOCKED"
  | "COMPLETED"
  | "CANCELED";

interface Participant {
  id: string;
  userId: string;
  status: string;
  position?: number | null;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    avatarUrl?: string | null;
    reliabilityBadge: string;
  };
}

interface SessionDetail {
  id: string;
  activity: { name: string; emoji: string };
  state: SessionState;
  title?: string | null;
  description?: string | null;
  venueName?: string | null;
  venueAddress?: string | null;
  location?: string | null;
  scheduledAt: string;
  durationMin: number;
  lockAt: string;
  minParticipants: number;
  maxParticipants: number;
  skillLevel?: string | null;
  vibeTags?: string[];
  participants: Participant[];
}

export default function SessionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const sessionId = params.id as string;

  const [session, setSession] = useState<SessionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [showLeaveWarning, setShowLeaveWarning] = useState(false);

  const fetchSession = useCallback(async () => {
    try {
      const resp = await api.get<{ session: SessionDetail }>(`/sessions/${sessionId}`);
      setSession(resp.session);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load session"
      );
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  if (loading) {
    return (
      <div className="max-w-md mx-auto px-4 pt-6 flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="max-w-md mx-auto px-4 pt-6">
        <button
          onClick={() => router.back()}
          className="tap-target w-10 h-10 flex items-center justify-center rounded-xl bg-slate-900 border border-slate-800 mb-6"
        >
          <ArrowLeft className="w-5 h-5 text-slate-400" />
        </button>
        <p className="text-center text-slate-500">Session not found</p>
      </div>
    );
  }

  const date = new Date(session.scheduledAt);
  const lockDate = new Date(session.lockAt);
  const isLockPast = isPast(lockDate);

  const joinedParticipants = session.participants.filter(
    (p) => p.status === "JOINED"
  );
  const waitlistedParticipants = session.participants.filter(
    (p) => p.status === "WAITLISTED"
  );
  const currentParticipant = session.participants.find(
    (p) => p.userId === user?.id
  );
  const isJoined = currentParticipant?.status === "JOINED";
  const isWaitlisted = currentParticipant?.status === "WAITLISTED";
  const isFull = joinedParticipants.length >= session.maxParticipants;
  const minReached = joinedParticipants.length >= session.minParticipants;
  const isLastAboveMin =
    isJoined &&
    joinedParticipants.length === session.minParticipants &&
    minReached;

  const canJoin =
    !currentParticipant &&
    session.state !== "COMPLETED" &&
    session.state !== "CANCELED" &&
    session.state !== "LOCKED";

  const canLeave =
    (isJoined || isWaitlisted) &&
    session.state !== "COMPLETED" &&
    session.state !== "CANCELED";

  const handleJoin = async () => {
    setActionLoading(true);
    try {
      await api.post(`/sessions/${sessionId}/join`);
      toast.success(isFull ? "Added to waitlist!" : "Joined session!");
      await fetchSession();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to join session"
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleLeave = async () => {
    if (isLastAboveMin && !showLeaveWarning) {
      setShowLeaveWarning(true);
      return;
    }

    setShowLeaveWarning(false);
    setActionLoading(true);
    try {
      await api.post(`/sessions/${sessionId}/leave`);
      toast.success("Left session");
      await fetchSession();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to leave session"
      );
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 pt-6 pb-4">
      {/* Back */}
      <button
        onClick={() => router.back()}
        className="tap-target w-10 h-10 flex items-center justify-center rounded-xl bg-slate-900 border border-slate-800 mb-6"
      >
        <ArrowLeft className="w-5 h-5 text-slate-400" />
      </button>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-4"
      >
        {/* Activity header */}
        <div className="card p-5">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-3">
              <span className="text-4xl">{session.activity.emoji}</span>
              <div>
                <h1 className="text-lg font-bold text-white">
                  {session.title || session.activity.name}
                </h1>
                <p className="text-xs text-slate-400">
                  {session.activity.name}
                </p>
              </div>
            </div>
            <StatusBadge status={session.state} size="lg" />
          </div>

          {session.description && (
            <p className="text-sm text-slate-400 mb-3">
              {session.description}
            </p>
          )}

          {/* Details grid */}
          <div className="flex flex-col gap-2.5 mt-4">
            <div className="flex items-center gap-2.5 text-sm text-slate-300">
              <Clock className="w-4 h-4 text-slate-500 flex-shrink-0" />
              <span>
                {format(date, "EEEE, MMM d")} at {format(date, "h:mm a")} ({session.durationMin} min)
              </span>
            </div>

            {(session.venueName || session.venueAddress || session.location) && (
              <div className="flex items-center gap-2.5 text-sm text-slate-300">
                <MapPin className="w-4 h-4 text-slate-500 flex-shrink-0" />
                <span>
                  {session.venueName || session.venueAddress || session.location}
                </span>
              </div>
            )}

            <div className="flex items-center gap-2.5 text-sm text-slate-300">
              <Users className="w-4 h-4 text-slate-500 flex-shrink-0" />
              <span>
                {joinedParticipants.length}/{session.maxParticipants} joined
                (min {session.minParticipants})
              </span>
              {minReached && (
                <CheckCircle className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
              )}
            </div>

            {!isLockPast &&
              (session.state === "FORMING" ||
                session.state === "CONFIRMED") && (
                <div className="flex items-center gap-2.5 text-sm text-slate-300">
                  <Lock className="w-4 h-4 text-slate-500 flex-shrink-0" />
                  <span>
                    Locks{" "}
                    {formatDistanceToNow(lockDate, { addSuffix: true })}
                  </span>
                </div>
              )}
          </div>

          {/* Vibe tags + skill */}
          {(session.vibeTags?.length || session.skillLevel) && (
            <div className="flex flex-wrap gap-1.5 mt-4">
              {session.skillLevel && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400 font-medium">
                  {session.skillLevel}
                </span>
              )}
              {session.vibeTags?.map((tag) => (
                <span
                  key={tag}
                  className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-400 font-medium"
                >
                  {tag.replace("_", " ")}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Participants */}
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-white mb-3">
            Participants ({joinedParticipants.length})
          </h2>
          {joinedParticipants.length === 0 ? (
            <p className="text-xs text-slate-500">
              No one has joined yet. Be the first!
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {joinedParticipants.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    if (p.userId !== user?.id)
                      router.push(`/profile/${p.userId}`);
                  }}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-800/50 border border-slate-700/50 tap-target"
                >
                  <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-xs font-semibold text-slate-300 flex-shrink-0">
                    {p.user.avatarUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={p.user.avatarUrl}
                        alt=""
                        className="w-8 h-8 rounded-full object-cover"
                      />
                    ) : (
                      `${p.user.firstName[0]}${p.user.lastName[0]}`
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-white truncate">
                      {p.user.firstName} {p.user.lastName[0]}.
                    </p>
                    <div
                      className={`w-1.5 h-1.5 rounded-full inline-block mr-1 ${
                        p.user.reliabilityBadge === "GREEN"
                          ? "bg-emerald-400"
                          : p.user.reliabilityBadge === "YELLOW"
                            ? "bg-yellow-400"
                            : "bg-red-400"
                      }`}
                    />
                    <span className="text-[10px] text-slate-500">
                      {p.user.reliabilityBadge === "GREEN"
                        ? "Reliable"
                        : p.user.reliabilityBadge === "YELLOW"
                          ? "Moderate"
                          : "At Risk"}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Waitlist */}
          {waitlistedParticipants.length > 0 && (
            <div className="mt-4 pt-3 border-t border-slate-700/50">
              <h3 className="text-xs font-semibold text-slate-500 mb-2">
                Waitlist ({waitlistedParticipants.length})
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {waitlistedParticipants.map((p) => (
                  <span
                    key={p.id}
                    className="text-[11px] px-2 py-1 rounded-lg bg-slate-800 text-slate-400"
                  >
                    {p.user.firstName} {p.user.lastName[0]}.
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Cancellation rules */}
        <div className="card p-4">
          <h3 className="text-xs font-semibold text-slate-400 mb-2">
            Cancellation rules
          </h3>
          <ul className="text-[11px] text-slate-500 space-y-1">
            <li>Cancel 24h+ before: no penalty</li>
            <li>Cancel 6-24h before: -5 reliability</li>
            <li>Cancel under 6h / no-show: -15 reliability</li>
            <li>Leaving as last above minimum warns others</li>
          </ul>
        </div>

        {/* Action buttons */}
        <div className="flex flex-col gap-2.5 mt-1">
          {canJoin && (
            <button
              onClick={handleJoin}
              disabled={actionLoading}
              className="btn-gradient w-full gap-2"
            >
              {actionLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isFull ? (
                <>
                  <UserPlus className="w-4 h-4" />
                  Join Waitlist
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  Join Session
                </>
              )}
            </button>
          )}

          {canLeave && (
            <button
              onClick={handleLeave}
              disabled={actionLoading}
              className="btn-danger w-full gap-2"
            >
              {actionLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <LogOut className="w-4 h-4" />
                  {isWaitlisted ? "Leave Waitlist" : "Leave Session"}
                </>
              )}
            </button>
          )}
        </div>

        {/* Last-above-min warning modal */}
        <AnimatePresence>
          {showLeaveWarning && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
              onClick={() => setShowLeaveWarning(false)}
            >
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="card p-5 max-w-sm w-full"
              >
                <div className="flex items-center gap-2 mb-3">
                  <AlertTriangle className="w-5 h-5 text-yellow-400" />
                  <h3 className="text-base font-semibold text-white">
                    Are you sure?
                  </h3>
                </div>
                <p className="text-sm text-slate-400 mb-4">
                  You are the last person keeping this session above the
                  minimum. If you leave, the session may be at risk of
                  cancellation.
                </p>
                <div className="flex gap-2.5">
                  <button
                    onClick={() => setShowLeaveWarning(false)}
                    className="btn-secondary flex-1 text-sm"
                  >
                    Stay
                  </button>
                  <button
                    onClick={handleLeave}
                    disabled={actionLoading}
                    className="btn-danger flex-1 text-sm"
                  >
                    {actionLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      "Leave Anyway"
                    )}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

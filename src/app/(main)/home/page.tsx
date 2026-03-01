"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { CalendarDays, Loader2, RefreshCw } from "lucide-react";
import toast from "react-hot-toast";
import api from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import SessionCard from "@/components/SessionCard";

interface SessionActivity {
  name: string;
  emoji: string;
}

interface SessionData {
  id: string;
  activity: SessionActivity;
  state: "FORMING" | "CONFIRMED" | "LOCKED" | "COMPLETED" | "CANCELED";
  scheduledAt: string;
  lockAt: string;
  minParticipants: number;
  maxParticipants: number;
  title?: string | null;
  venueName?: string | null;
  _count?: { participants: number };
  participants?: Array<{ status: string }>;
}

export default function HomePage() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<SessionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchSessions = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const data = await api.get<{ sessions: SessionData[] }>("/sessions");
      const list = data?.sessions || [];
      setSessions(Array.isArray(list) ? list : []);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load sessions"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  const getParticipantCount = (session: SessionData): number => {
    if (session._count?.participants !== undefined)
      return session._count.participants;
    if (session.participants)
      return session.participants.filter((p) => p.status === "JOINED").length;
    return 0;
  };

  const activeSessions = sessions.filter(
    (s) => s.state !== "COMPLETED" && s.state !== "CANCELED"
  );
  const pastSessions = sessions.filter(
    (s) => s.state === "COMPLETED" || s.state === "CANCELED"
  );

  return (
    <div className="max-w-md mx-auto px-4 pt-6 pb-4">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between mb-6"
      >
        <div>
          <h1 className="text-xl font-bold text-white">Your Week</h1>
          <p className="text-sm text-slate-400">
            {getGreeting()}, {user?.firstName || "there"}
          </p>
        </div>
        <button
          onClick={() => fetchSessions(true)}
          disabled={refreshing}
          className="tap-target w-10 h-10 flex items-center justify-center rounded-xl bg-slate-900 border border-slate-800"
        >
          <RefreshCw
            className={`w-4 h-4 text-slate-400 ${refreshing ? "animate-spin" : ""}`}
          />
        </button>
      </motion.div>

      {/* Loading */}
      {loading && (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="w-6 h-6 text-emerald-500 animate-spin mb-3" />
          <p className="text-sm text-slate-500">Loading sessions...</p>
        </div>
      )}

      {/* Empty */}
      {!loading && sessions.length === 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center justify-center py-20 text-center"
        >
          <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center mb-4">
            <CalendarDays className="w-7 h-7 text-slate-600" />
          </div>
          <h3 className="text-base font-semibold text-white mb-1">
            No sessions yet
          </h3>
          <p className="text-sm text-slate-500 max-w-[240px]">
            Set your activity preferences and we will match you with a group
            this week.
          </p>
        </motion.div>
      )}

      {/* Active sessions */}
      {!loading && activeSessions.length > 0 && (
        <div className="mb-6">
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            Upcoming
          </h2>
          <div className="flex flex-col gap-3">
            {activeSessions.map((session, i) => (
              <motion.div
                key={session.id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
              >
                <SessionCard
                  id={session.id}
                  activity={session.activity}
                  state={session.state}
                  scheduledAt={session.scheduledAt}
                  lockAt={session.lockAt}
                  minParticipants={session.minParticipants}
                  maxParticipants={session.maxParticipants}
                  participantCount={getParticipantCount(session)}
                  title={session.title}
                  venueName={session.venueName}
                />
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Past sessions */}
      {!loading && pastSessions.length > 0 && (
        <div>
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            Past
          </h2>
          <div className="flex flex-col gap-3">
            {pastSessions.map((session) => (
              <SessionCard
                key={session.id}
                id={session.id}
                activity={session.activity}
                state={session.state}
                scheduledAt={session.scheduledAt}
                lockAt={session.lockAt}
                minParticipants={session.minParticipants}
                maxParticipants={session.maxParticipants}
                participantCount={getParticipantCount(session)}
                title={session.title}
                venueName={session.venueName}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

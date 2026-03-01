"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { CalendarDays, Loader2, Search } from "lucide-react";
import toast from "react-hot-toast";
import api from "@/lib/api";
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
  participantCount?: number;
  participants?: Array<{ status: string }>;
}

type TabValue = "browse" | "my";

export default function SessionsPage() {
  const [tab, setTab] = useState<TabValue>("browse");
  const [browseSessions, setBrowseSessions] = useState<SessionData[]>([]);
  const [mySessions, setMySessions] = useState<SessionData[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchBrowse = useCallback(async () => {
    try {
      const data = await api.get<{ sessions: SessionData[] }>(
        "/sessions/browse"
      );
      setBrowseSessions(data.sessions || []);
    } catch {
      setBrowseSessions([]);
    }
  }, []);

  const fetchMy = useCallback(async () => {
    try {
      const data = await api.get<{ sessions: SessionData[] }>(
        "/sessions?status=all"
      );
      setMySessions(data.sessions || []);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load sessions"
      );
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchBrowse(), fetchMy()]).finally(() => setLoading(false));
  }, [fetchBrowse, fetchMy]);

  const getParticipantCount = (session: SessionData): number => {
    if (session.participantCount !== undefined) return session.participantCount;
    if (session.participants)
      return session.participants.filter((p) => p.status === "JOINED").length;
    return 0;
  };

  const displaySessions = tab === "browse" ? browseSessions : mySessions;

  return (
    <div className="max-w-md mx-auto px-4 pt-6 pb-4">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-white">Sessions</h1>
      </div>

      <div className="flex gap-1 bg-slate-900 rounded-xl p-1 mb-6">
        {(["browse", "my"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 text-xs font-medium py-2 rounded-lg tap-target transition-all ${
              tab === t
                ? "bg-emerald-500/15 text-emerald-400"
                : "text-slate-400"
            }`}
          >
            {t === "browse" ? "Browse" : "My Sessions"}
          </button>
        ))}
      </div>

      {loading && (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="w-6 h-6 text-emerald-500 animate-spin mb-3" />
          <p className="text-sm text-slate-500">Loading sessions...</p>
        </div>
      )}

      {!loading && displaySessions.length === 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center justify-center py-20 text-center"
        >
          <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center mb-4">
            {tab === "browse" ? (
              <Search className="w-7 h-7 text-slate-600" />
            ) : (
              <CalendarDays className="w-7 h-7 text-slate-600" />
            )}
          </div>
          <h3 className="text-base font-semibold text-white mb-1">
            {tab === "browse" ? "No open sessions" : "No sessions yet"}
          </h3>
          <p className="text-sm text-slate-500 max-w-[240px]">
            {tab === "browse"
              ? "Check back later for new sessions to join."
              : "Set your activity preferences to get matched."}
          </p>
        </motion.div>
      )}

      {!loading && displaySessions.length > 0 && (
        <div className="flex flex-col gap-3">
          {displaySessions.map((session, i) => (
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
      )}
    </div>
  );
}

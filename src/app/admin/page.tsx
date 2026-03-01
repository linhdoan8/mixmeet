"use client";

import { useEffect, useState, useCallback } from "react";

// ============================================================================
// Types
// ============================================================================

interface DashboardStats {
  users: {
    total: number;
    active: number;
    byPlan: Array<{ plan: string; count: number }>;
    byBadge: Array<{ badge: string; count: number }>;
    reliability: { average: number; min: number; max: number };
  };
  sessions: {
    active: number;
    byState: Array<{ state: string; count: number }>;
    canceledLast30Days: number;
    upcoming: Array<{
      id: string;
      title: string;
      state: string;
      scheduledAt: string;
      durationMin: number;
      activity: { name: string; emoji: string; type: string };
      participantCount: number;
      minParticipants: number;
      maxParticipants: number;
      skillLevel: string | null;
      vibeTags: string[];
    }>;
  };
  activities: {
    popular: Array<{
      id: string;
      name: string;
      emoji: string;
      type: string;
      preferenceCount: number;
      sessionCount: number;
    }>;
  };
  cancellations: {
    recent: Array<{
      id: string;
      canceledAt: string | null;
      user: { name: string; email: string; reliabilityScore: number };
      session: { title: string; scheduledAt: string; activity: string };
    }>;
  };
}

// ============================================================================
// Helper Components
// ============================================================================

function StatCard({
  label,
  value,
  sublabel,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-5 shadow-sm">
      <p className="text-sm text-gray-500 font-medium">{label}</p>
      <p className="text-3xl font-bold text-gray-900 mt-1">{value}</p>
      {sublabel && <p className="text-xs text-gray-400 mt-1">{sublabel}</p>}
    </div>
  );
}

function StateBadge({ state }: { state: string }) {
  const colors: Record<string, string> = {
    FORMING: "bg-yellow-100 text-yellow-800",
    CONFIRMED: "bg-green-100 text-green-800",
    LOCKED: "bg-blue-100 text-blue-800",
    COMPLETED: "bg-gray-100 text-gray-600",
    CANCELED: "bg-red-100 text-red-800",
  };

  return (
    <span
      className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${colors[state] || "bg-gray-100 text-gray-600"}`}
    >
      {state}
    </span>
  );
}

function BadgeIndicator({ badge }: { badge: string }) {
  const colors: Record<string, string> = {
    GREEN: "bg-green-500",
    YELLOW: "bg-yellow-500",
    RED: "bg-red-500",
  };

  return (
    <span
      className={`inline-block w-3 h-3 rounded-full ${colors[badge] || "bg-gray-400"}`}
    />
  );
}

// ============================================================================
// Admin Dashboard Page
// ============================================================================

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seedLoading, setSeedLoading] = useState(false);
  const [generateLoading, setGenerateLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const fetchStats = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/admin/dashboard");
      const json = await res.json();
      if (json.success) {
        setStats(json.data);
      } else {
        setError(json.error?.message || "Failed to load dashboard stats");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const handleSeed = async () => {
    if (!confirm("This will delete all existing data and re-seed. Are you sure?")) {
      return;
    }

    setSeedLoading(true);
    setActionMessage(null);
    try {
      const res = await fetch("/api/admin/seed", { method: "POST" });
      const json = await res.json();
      if (json.success) {
        setActionMessage(`Seed complete! ${json.data.stats.users} users, ${json.data.stats.sessions} sessions created.`);
        fetchStats();
      } else {
        setActionMessage(`Seed failed: ${json.error?.message}`);
      }
    } catch (err) {
      setActionMessage(`Seed error: ${err instanceof Error ? err.message : "Unknown error"}`);
    } finally {
      setSeedLoading(false);
    }
  };

  const handleGenerate = async () => {
    setGenerateLoading(true);
    setActionMessage(null);
    try {
      const res = await fetch("/api/sessions/generate", { method: "POST" });
      const json = await res.json();
      if (json.success) {
        const count = json.data?.sessions?.length ?? json.data?.count ?? "?";
        setActionMessage(`Generated ${count} new sessions!`);
        fetchStats();
      } else {
        setActionMessage(`Generate failed: ${json.error?.message}`);
      }
    } catch (err) {
      setActionMessage(`Generate error: ${err instanceof Error ? err.message : "Unknown error"}`);
    } finally {
      setGenerateLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-500 text-lg">Loading dashboard...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 max-w-md">
          <h2 className="text-red-800 font-semibold">Error</h2>
          <p className="text-red-600 mt-2">{error}</p>
          <button
            onClick={fetchStats}
            className="mt-4 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 text-sm"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!stats) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">MixMeet Admin</h1>
              <p className="text-sm text-gray-500 mt-1">Platform overview and management</p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleGenerate}
                disabled={generateLoading}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-colors"
              >
                {generateLoading ? "Generating..." : "Generate Sessions"}
              </button>
              <button
                onClick={handleSeed}
                disabled={seedLoading}
                className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-colors"
              >
                {seedLoading ? "Seeding..." : "Seed Database"}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        {/* Action Message */}
        {actionMessage && (
          <div
            className={`mb-6 p-4 rounded-lg border ${
              actionMessage.includes("failed") || actionMessage.includes("error")
                ? "bg-red-50 border-red-200 text-red-700"
                : "bg-green-50 border-green-200 text-green-700"
            }`}
          >
            {actionMessage}
          </div>
        )}

        {/* Top Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <StatCard label="Total Users" value={stats.users.total} sublabel={`${stats.users.active} active`} />
          <StatCard label="Active Sessions" value={stats.sessions.active} />
          <StatCard label="Avg Reliability" value={`${stats.users.reliability.average}%`} sublabel={`Min: ${stats.users.reliability.min}, Max: ${stats.users.reliability.max}`} />
          <StatCard label="Cancellations (30d)" value={stats.sessions.canceledLast30Days} />
        </div>

        {/* Plan & Badge Breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {/* Users by Plan */}
          <div className="bg-white border border-gray-200 rounded-lg p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Users by Plan</h3>
            <div className="space-y-2">
              {stats.users.byPlan.map((p) => (
                <div key={p.plan} className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">{p.plan}</span>
                  <div className="flex items-center gap-2">
                    <div className="w-32 bg-gray-100 rounded-full h-2">
                      <div
                        className="bg-indigo-500 h-2 rounded-full"
                        style={{ width: `${(p.count / stats.users.total) * 100}%` }}
                      />
                    </div>
                    <span className="text-sm font-medium text-gray-700 w-8 text-right">{p.count}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Users by Reliability Badge */}
          <div className="bg-white border border-gray-200 rounded-lg p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Reliability Distribution</h3>
            <div className="space-y-2">
              {stats.users.byBadge.map((b) => (
                <div key={b.badge} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BadgeIndicator badge={b.badge} />
                    <span className="text-sm text-gray-600">{b.badge}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-32 bg-gray-100 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full ${
                          b.badge === "GREEN" ? "bg-green-500" : b.badge === "YELLOW" ? "bg-yellow-500" : "bg-red-500"
                        }`}
                        style={{ width: `${(b.count / stats.users.total) * 100}%` }}
                      />
                    </div>
                    <span className="text-sm font-medium text-gray-700 w-8 text-right">{b.count}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sessions by State */}
        <div className="bg-white border border-gray-200 rounded-lg p-5 shadow-sm mb-8">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">Sessions by State</h3>
          <div className="flex flex-wrap gap-4">
            {stats.sessions.byState.map((s) => (
              <div key={s.state} className="flex items-center gap-2">
                <StateBadge state={s.state} />
                <span className="text-sm font-medium text-gray-700">{s.count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Popular Activities */}
        <div className="bg-white border border-gray-200 rounded-lg p-5 shadow-sm mb-8">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">Most Popular Activities</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-2 px-2 text-gray-500 font-medium">Activity</th>
                  <th className="text-left py-2 px-2 text-gray-500 font-medium">Type</th>
                  <th className="text-right py-2 px-2 text-gray-500 font-medium">Preferences</th>
                  <th className="text-right py-2 px-2 text-gray-500 font-medium">Sessions</th>
                </tr>
              </thead>
              <tbody>
                {stats.activities.popular.map((a) => (
                  <tr key={a.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="py-2 px-2">
                      <span className="mr-2">{a.emoji}</span>
                      {a.name}
                    </td>
                    <td className="py-2 px-2 text-gray-500">{a.type}</td>
                    <td className="py-2 px-2 text-right font-medium">{a.preferenceCount}</td>
                    <td className="py-2 px-2 text-right font-medium">{a.sessionCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Upcoming Sessions */}
        <div className="bg-white border border-gray-200 rounded-lg p-5 shadow-sm mb-8">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">Upcoming Sessions</h3>
          {stats.sessions.upcoming.length === 0 ? (
            <p className="text-sm text-gray-400">No upcoming sessions</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left py-2 px-2 text-gray-500 font-medium">Session</th>
                    <th className="text-left py-2 px-2 text-gray-500 font-medium">Activity</th>
                    <th className="text-left py-2 px-2 text-gray-500 font-medium">State</th>
                    <th className="text-left py-2 px-2 text-gray-500 font-medium">Scheduled</th>
                    <th className="text-right py-2 px-2 text-gray-500 font-medium">Participants</th>
                    <th className="text-left py-2 px-2 text-gray-500 font-medium">Skill</th>
                    <th className="text-left py-2 px-2 text-gray-500 font-medium">Vibes</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.sessions.upcoming.map((s) => (
                    <tr key={s.id} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="py-2 px-2 font-medium text-gray-900">
                        {s.title || "Untitled"}
                      </td>
                      <td className="py-2 px-2">
                        <span className="mr-1">{s.activity.emoji}</span>
                        {s.activity.name}
                      </td>
                      <td className="py-2 px-2">
                        <StateBadge state={s.state} />
                      </td>
                      <td className="py-2 px-2 text-gray-500">
                        {new Date(s.scheduledAt).toLocaleDateString("en-SG", {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="py-2 px-2 text-right">
                        <span
                          className={`font-medium ${
                            s.participantCount >= s.minParticipants
                              ? "text-green-600"
                              : "text-orange-500"
                          }`}
                        >
                          {s.participantCount}
                        </span>
                        <span className="text-gray-400">/{s.maxParticipants}</span>
                      </td>
                      <td className="py-2 px-2 text-gray-500">
                        {s.skillLevel || "-"}
                      </td>
                      <td className="py-2 px-2">
                        <div className="flex flex-wrap gap-1">
                          {s.vibeTags.map((v) => (
                            <span
                              key={v}
                              className="px-1.5 py-0.5 bg-indigo-50 text-indigo-600 rounded text-xs"
                            >
                              {v}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Recent Cancellations */}
        <div className="bg-white border border-gray-200 rounded-lg p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">Recent Cancellations (7 days)</h3>
          {stats.cancellations.recent.length === 0 ? (
            <p className="text-sm text-gray-400">No recent cancellations</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left py-2 px-2 text-gray-500 font-medium">User</th>
                    <th className="text-left py-2 px-2 text-gray-500 font-medium">Session</th>
                    <th className="text-left py-2 px-2 text-gray-500 font-medium">Activity</th>
                    <th className="text-right py-2 px-2 text-gray-500 font-medium">Reliability</th>
                    <th className="text-left py-2 px-2 text-gray-500 font-medium">Canceled At</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.cancellations.recent.map((c) => (
                    <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="py-2 px-2">
                        <div>
                          <span className="font-medium text-gray-900">{c.user.name}</span>
                          <span className="block text-xs text-gray-400">{c.user.email}</span>
                        </div>
                      </td>
                      <td className="py-2 px-2 text-gray-700">{c.session.title}</td>
                      <td className="py-2 px-2">{c.session.activity}</td>
                      <td className="py-2 px-2 text-right">
                        <span
                          className={`font-medium ${
                            c.user.reliabilityScore >= 70
                              ? "text-green-600"
                              : c.user.reliabilityScore >= 40
                                ? "text-yellow-600"
                                : "text-red-600"
                          }`}
                        >
                          {c.user.reliabilityScore}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-gray-500">
                        {c.canceledAt
                          ? new Date(c.canceledAt).toLocaleDateString("en-SG", {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

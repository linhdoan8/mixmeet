"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bell,
  CheckCheck,
  Loader2,
  Calendar,
  UserPlus,
  AlertTriangle,
  PartyPopper,
  Clock,
  Info,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "@/lib/api";
import { formatDistanceToNow } from "date-fns";

interface NotificationData {
  id: string;
  type: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

interface NotificationsResponse {
  notifications: NotificationData[];
  pagination: {
    page: number;
    total: number;
    totalPages: number;
  };
}

const typeIcons: Record<string, typeof Bell> = {
  SESSION_CONFIRMED: PartyPopper,
  SESSION_CANCELED: AlertTriangle,
  LAST_ABOVE_MIN: AlertTriangle,
  PROMOTED_FROM_WAITLIST: UserPlus,
  REMINDER_24H: Clock,
  REMINDER_2H: Clock,
  SESSION_COMPLETED: Calendar,
  GENERAL: Info,
};

const typeColors: Record<string, string> = {
  SESSION_CONFIRMED: "text-emerald-400 bg-emerald-500/15",
  SESSION_CANCELED: "text-red-400 bg-red-500/15",
  LAST_ABOVE_MIN: "text-yellow-400 bg-yellow-500/15",
  PROMOTED_FROM_WAITLIST: "text-blue-400 bg-blue-500/15",
  REMINDER_24H: "text-purple-400 bg-purple-500/15",
  REMINDER_2H: "text-purple-400 bg-purple-500/15",
  SESSION_COMPLETED: "text-slate-400 bg-slate-500/15",
  GENERAL: "text-slate-400 bg-slate-500/15",
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationData[]>([]);
  const [loading, setLoading] = useState(true);
  const [markingRead, setMarkingRead] = useState(false);

  const fetchNotifications = useCallback(async () => {
    try {
      const data = await api.get<NotificationsResponse>("/notifications");
      setNotifications(data.notifications || []);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load notifications"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const markAllRead = async () => {
    setMarkingRead(true);
    try {
      await api.patch("/notifications", { all: true });
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, isRead: true }))
      );
      toast.success("All marked as read");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to mark as read"
      );
    } finally {
      setMarkingRead(false);
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="max-w-md mx-auto px-4 pt-6 pb-4">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-white">Notifications</h1>
          {unreadCount > 0 && (
            <p className="text-xs text-slate-400 mt-0.5">
              {unreadCount} unread
            </p>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllRead}
            disabled={markingRead}
            className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium tap-target px-2 py-1"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark all read
          </button>
        )}
      </div>

      {loading && (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="w-6 h-6 text-emerald-500 animate-spin mb-3" />
          <p className="text-sm text-slate-500">Loading notifications...</p>
        </div>
      )}

      {!loading && notifications.length === 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center justify-center py-20 text-center"
        >
          <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center mb-4">
            <Bell className="w-7 h-7 text-slate-600" />
          </div>
          <h3 className="text-base font-semibold text-white mb-1">
            No notifications
          </h3>
          <p className="text-sm text-slate-500 max-w-[240px]">
            You will see session updates and reminders here.
          </p>
        </motion.div>
      )}

      {!loading && notifications.length > 0 && (
        <div className="flex flex-col gap-2">
          <AnimatePresence>
            {notifications.map((notif, i) => {
              const Icon = typeIcons[notif.type] || Bell;
              const colorClass =
                typeColors[notif.type] || "text-slate-400 bg-slate-500/15";

              return (
                <motion.div
                  key={notif.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className={`card p-3.5 flex items-start gap-3 transition-all ${
                    notif.isRead ? "opacity-60" : ""
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${colorClass}`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3
                        className={`text-sm font-semibold leading-tight ${
                          notif.isRead ? "text-slate-400" : "text-white"
                        }`}
                      >
                        {notif.title}
                      </h3>
                      {!notif.isRead && (
                        <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0 mt-1.5" />
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                      {notif.body}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-1.5">
                      {formatDistanceToNow(new Date(notif.createdAt), {
                        addSuffix: true,
                      })}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

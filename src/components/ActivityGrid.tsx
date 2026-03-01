"use client";

import { motion } from "framer-motion";
import { clsx } from "clsx";

interface ActivityItem {
  id: string;
  name: string;
  emoji: string;
}

interface ActivityGridProps {
  activities: ActivityItem[];
  selected: Set<string>;
  onToggle: (id: string) => void;
}

export default function ActivityGrid({
  activities,
  selected,
  onToggle,
}: ActivityGridProps) {
  return (
    <div className="grid grid-cols-3 gap-2.5">
      {activities.map((activity, i) => {
        const isSelected = selected.has(activity.id);
        return (
          <motion.button
            key={activity.id}
            type="button"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3, delay: i * 0.03 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => onToggle(activity.id)}
            className={clsx(
              "tap-target flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border transition-all",
              isSelected
                ? "bg-emerald-500/15 border-emerald-500/50 ring-1 ring-emerald-500/30"
                : "bg-slate-900 border-slate-700/50 hover:border-slate-600"
            )}
          >
            <span className="text-2xl">{activity.emoji}</span>
            <span
              className={clsx(
                "text-[11px] font-medium leading-tight text-center",
                isSelected ? "text-emerald-400" : "text-slate-400"
              )}
            >
              {activity.name}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

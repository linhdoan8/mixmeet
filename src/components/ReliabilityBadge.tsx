"use client";

import { clsx } from "clsx";
import { ShieldCheck } from "lucide-react";

type Badge = "GREEN" | "YELLOW" | "RED";

interface ReliabilityBadgeProps {
  badge: Badge;
  score: number;
  size?: "sm" | "md" | "lg";
  showScore?: boolean;
  className?: string;
}

const badgeConfig: Record<
  Badge,
  { label: string; bg: string; text: string; icon: string }
> = {
  GREEN: {
    label: "Reliable",
    bg: "bg-emerald-500/15",
    text: "text-emerald-400",
    icon: "text-emerald-400",
  },
  YELLOW: {
    label: "Moderate",
    bg: "bg-yellow-500/15",
    text: "text-yellow-400",
    icon: "text-yellow-400",
  },
  RED: {
    label: "At Risk",
    bg: "bg-red-500/15",
    text: "text-red-400",
    icon: "text-red-400",
  },
};

const sizes = {
  sm: { container: "text-[10px] px-2 py-0.5 gap-1", icon: "w-3 h-3" },
  md: { container: "text-xs px-2.5 py-1 gap-1.5", icon: "w-3.5 h-3.5" },
  lg: { container: "text-sm px-3 py-1.5 gap-2", icon: "w-4 h-4" },
};

export default function ReliabilityBadge({
  badge,
  score,
  size = "md",
  showScore = true,
  className,
}: ReliabilityBadgeProps) {
  const c = badgeConfig[badge];
  const s = sizes[size];

  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-full font-medium",
        c.bg,
        c.text,
        s.container,
        className
      )}
    >
      <ShieldCheck className={clsx(c.icon, s.icon)} />
      {showScore ? `${score}%` : c.label}
    </span>
  );
}

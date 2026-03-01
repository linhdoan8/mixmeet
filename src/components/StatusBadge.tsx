"use client";

import { clsx } from "clsx";

type SessionState =
  | "FORMING"
  | "CONFIRMED"
  | "LOCKED"
  | "COMPLETED"
  | "CANCELED";

interface StatusBadgeProps {
  status: SessionState;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const config: Record<
  SessionState,
  { label: string; bg: string; text: string; dot: string }
> = {
  FORMING: {
    label: "Forming",
    bg: "bg-yellow-500/15",
    text: "text-yellow-400",
    dot: "bg-yellow-400",
  },
  CONFIRMED: {
    label: "Confirmed",
    bg: "bg-emerald-500/15",
    text: "text-emerald-400",
    dot: "bg-emerald-400",
  },
  LOCKED: {
    label: "Locked",
    bg: "bg-blue-500/15",
    text: "text-blue-400",
    dot: "bg-blue-400",
  },
  COMPLETED: {
    label: "Completed",
    bg: "bg-purple-500/15",
    text: "text-purple-400",
    dot: "bg-purple-400",
  },
  CANCELED: {
    label: "Canceled",
    bg: "bg-red-500/15",
    text: "text-red-400",
    dot: "bg-red-400",
  },
};

const sizes = {
  sm: "text-[10px] px-2 py-0.5 gap-1",
  md: "text-xs px-2.5 py-1 gap-1.5",
  lg: "text-sm px-3 py-1.5 gap-2",
};

const dotSizes = {
  sm: "w-1.5 h-1.5",
  md: "w-2 h-2",
  lg: "w-2.5 h-2.5",
};

export default function StatusBadge({
  status,
  size = "md",
  className,
}: StatusBadgeProps) {
  const c = config[status];

  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-full font-medium",
        c.bg,
        c.text,
        sizes[size],
        className
      )}
    >
      <span className={clsx("rounded-full", c.dot, dotSizes[size])} />
      {c.label}
    </span>
  );
}

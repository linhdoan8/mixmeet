"use client";

import { usePathname, useRouter } from "next/navigation";
import { Home, CalendarDays, User, Bell } from "lucide-react";
import { clsx } from "clsx";
import { motion } from "framer-motion";

const tabs = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/sessions", label: "Sessions", icon: CalendarDays },
  { href: "/profile", label: "Profile", icon: User },
  { href: "/notifications", label: "Alerts", icon: Bell },
] as const;

export default function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();

  const isActive = (href: string) => {
    if (href === "/home") return pathname === "/home";
    return pathname.startsWith(href);
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-slate-950/90 backdrop-blur-lg border-t border-slate-800/80 pb-safe">
      <div className="max-w-md mx-auto flex items-center justify-around h-16">
        {tabs.map((tab) => {
          const active = isActive(tab.href);
          return (
            <button
              key={tab.href}
              onClick={() => router.push(tab.href)}
              className={clsx(
                "tap-target flex flex-col items-center justify-center gap-0.5 flex-1 py-2 relative transition-colors",
                active ? "text-emerald-400" : "text-slate-500"
              )}
            >
              {active && (
                <motion.div
                  layoutId="bottom-nav-indicator"
                  className="absolute -top-px left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-emerald-400"
                  transition={{ type: "spring", stiffness: 500, damping: 35 }}
                />
              )}
              <tab.icon className="w-5 h-5" strokeWidth={active ? 2.5 : 2} />
              <span className="text-[10px] font-medium">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

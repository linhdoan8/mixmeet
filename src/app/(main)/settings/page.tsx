"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  LogOut,
  User,
  Shield,
  Crown,
  ChevronRight,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "@/hooks/useAuth";

export default function SettingsPage() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const handleLogout = () => {
    logout();
    toast.success("Logged out");
  };

  const planColors: Record<string, string> = {
    FREE: "text-slate-400",
    PRO: "text-blue-400",
    MAX: "text-purple-400",
  };

  return (
    <div className="max-w-md mx-auto px-4 pt-6 pb-4">
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => router.back()}
          className="tap-target w-10 h-10 flex items-center justify-center rounded-xl bg-slate-900 border border-slate-800"
        >
          <ArrowLeft className="w-5 h-5 text-slate-400" />
        </button>
        <h1 className="text-xl font-bold text-white">Settings</h1>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-3"
      >
        <div className="card p-1">
          <h3 className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider px-3 pt-3 pb-1">
            Account
          </h3>

          <button
            onClick={() => router.push("/profile")}
            className="flex items-center gap-3 w-full p-3 rounded-xl tap-target hover:bg-slate-800/50 transition-colors"
          >
            <User className="w-5 h-5 text-slate-400" />
            <div className="flex-1 text-left">
              <p className="text-sm text-white">Edit Profile</p>
              <p className="text-[11px] text-slate-500">{user?.email}</p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-600" />
          </button>

          <button
            onClick={() => router.push("/onboarding")}
            className="flex items-center gap-3 w-full p-3 rounded-xl tap-target hover:bg-slate-800/50 transition-colors"
          >
            <Shield className="w-5 h-5 text-slate-400" />
            <div className="flex-1 text-left">
              <p className="text-sm text-white">Activity Preferences</p>
              <p className="text-[11px] text-slate-500">
                Update activities & availability
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-600" />
          </button>
        </div>

        <div className="card p-4">
          <h3 className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider mb-3">
            Plan
          </h3>
          <div className="flex items-center gap-3">
            <Crown
              className={`w-5 h-5 ${planColors[user?.planTier || "FREE"]}`}
            />
            <div className="flex-1">
              <p className="text-sm font-medium text-white">
                {user?.planTier || "FREE"} Plan
              </p>
              <p className="text-[11px] text-slate-500">
                {user?.planTier === "MAX"
                  ? "Unlimited cancellations"
                  : user?.planTier === "PRO"
                    ? "8 cancellations/month"
                    : "3 cancellations/month"}
              </p>
            </div>
          </div>
        </div>

        <div className="card p-1 mt-4">
          <button
            onClick={() => setShowLogoutConfirm(true)}
            className="flex items-center gap-3 w-full p-3 rounded-xl tap-target hover:bg-red-500/10 transition-colors"
          >
            <LogOut className="w-5 h-5 text-red-400" />
            <p className="text-sm text-red-400 font-medium">Log Out</p>
          </button>
        </div>

        <p className="text-center text-[10px] text-slate-600 mt-6">
          MixMeet v0.1.0 (beta)
        </p>
      </motion.div>

      {showLogoutConfirm && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          onClick={() => setShowLogoutConfirm(false)}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
            className="card p-5 max-w-sm w-full"
          >
            <h3 className="text-base font-semibold text-white mb-2">
              Log out?
            </h3>
            <p className="text-sm text-slate-400 mb-4">
              You will need to log in again to access your account.
            </p>
            <div className="flex gap-2.5">
              <button
                onClick={() => setShowLogoutConfirm(false)}
                className="btn-secondary flex-1 text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleLogout}
                className="btn-danger flex-1 text-sm"
              >
                Log Out
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}

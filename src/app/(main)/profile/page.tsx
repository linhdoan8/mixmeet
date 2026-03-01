"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Settings,
  Camera,
  Edit3,
  Loader2,
  Award,
  CalendarCheck,
  XCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import ReliabilityBadge from "@/components/ReliabilityBadge";

interface ProfileData {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  bio?: string | null;
  avatarUrl?: string | null;
  planTier: string;
  reliabilityScore: number;
  reliabilityBadge: "GREEN" | "YELLOW" | "RED";
  cancelsThisMonth: number;
  preferences?: Array<{
    activity: {
      name: string;
      emoji: string;
    };
  }>;
  _count?: {
    participants: number;
  };
  photoPosts?: Array<{
    id: string;
    imageUrl: string;
    caption?: string | null;
  }>;
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, updateUser } = useAuth();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [bio, setBio] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchProfile = useCallback(async () => {
    try {
      const resp = await api.get<{ profile: ProfileData }>("/profile");
      const data = resp.profile;
      setProfile(data);
      setBio(data?.bio || "");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load profile"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleSaveBio = async () => {
    setSaving(true);
    try {
      await api.patch("/profile", { bio });
      updateUser({ bio });
      setEditing(false);
      toast.success("Bio updated!");
      await fetchProfile();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save bio");
    } finally {
      setSaving(false);
    }
  };

  const planColors: Record<string, string> = {
    FREE: "bg-slate-700 text-slate-300",
    PRO: "bg-blue-500/15 text-blue-400",
    MAX: "bg-purple-500/15 text-purple-400",
  };

  if (loading) {
    return (
      <div className="max-w-md mx-auto px-4 pt-6 flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
      </div>
    );
  }

  const displayProfile = profile || {
    id: user?.id || "",
    firstName: user?.firstName || "",
    lastName: user?.lastName || "",
    email: user?.email || "",
    bio: user?.bio || null,
    avatarUrl: user?.avatarUrl || null,
    planTier: user?.planTier || "FREE",
    reliabilityScore: user?.reliabilityScore || 80,
    reliabilityBadge: (user?.reliabilityBadge as "GREEN" | "YELLOW" | "RED") || "GREEN",
    cancelsThisMonth: user?.cancelsThisMonth || 0,
  };

  const attendedCount =
    (profile?._count?.participants || 0);
  const cancelRate =
    displayProfile.cancelsThisMonth > 0 && attendedCount > 0
      ? Math.round(
          (displayProfile.cancelsThisMonth /
            (attendedCount + displayProfile.cancelsThisMonth)) *
            100
        )
      : 0;

  return (
    <div className="max-w-md mx-auto px-4 pt-6 pb-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-white">Profile</h1>
        <button
          onClick={() => router.push("/settings")}
          className="tap-target w-10 h-10 flex items-center justify-center rounded-xl bg-slate-900 border border-slate-800"
        >
          <Settings className="w-4 h-4 text-slate-400" />
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-4"
      >
        {/* Avatar + name card */}
        <div className="card p-5 flex flex-col items-center">
          <div className="relative mb-3">
            <div className="w-20 h-20 rounded-full bg-slate-700 flex items-center justify-center text-2xl font-bold text-slate-300 overflow-hidden">
              {displayProfile.avatarUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={displayProfile.avatarUrl}
                  alt=""
                  className="w-20 h-20 rounded-full object-cover"
                />
              ) : (
                `${displayProfile.firstName[0]}${displayProfile.lastName[0]}`
              )}
            </div>
            <button className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-emerald-500 flex items-center justify-center">
              <Camera className="w-3.5 h-3.5 text-white" />
            </button>
          </div>

          <h2 className="text-lg font-bold text-white">
            {displayProfile.firstName} {displayProfile.lastName}
          </h2>
          <p className="text-xs text-slate-500 mb-2">
            {displayProfile.email}
          </p>

          {/* Badges */}
          <div className="flex items-center gap-2">
            <ReliabilityBadge
              badge={displayProfile.reliabilityBadge}
              score={displayProfile.reliabilityScore}
              size="sm"
            />
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                planColors[displayProfile.planTier] || planColors.FREE
              }`}
            >
              {displayProfile.planTier}
            </span>
          </div>
        </div>

        {/* Bio */}
        <div className="card p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-white">Bio</h3>
            <button
              onClick={() => setEditing(!editing)}
              className="tap-target p-1"
            >
              <Edit3 className="w-3.5 h-3.5 text-slate-500" />
            </button>
          </div>
          {editing ? (
            <div className="flex flex-col gap-2">
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell people about yourself..."
                maxLength={200}
                rows={3}
                className="input-field resize-none text-sm"
              />
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-slate-500">
                  {bio.length}/200
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setEditing(false);
                      setBio(displayProfile.bio || "");
                    }}
                    className="text-xs text-slate-400 py-1 px-2"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveBio}
                    disabled={saving}
                    className="text-xs text-emerald-400 font-medium py-1 px-2"
                  >
                    {saving ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      "Save"
                    )}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-400">
              {displayProfile.bio || "No bio yet. Tap the edit icon to add one."}
            </p>
          )}
        </div>

        {/* Activity tags */}
        {profile?.preferences && profile.preferences.length > 0 && (
          <div className="card p-4">
            <h3 className="text-sm font-semibold text-white mb-2">
              Activities
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {profile.preferences.map((pref, i) => (
                <span
                  key={i}
                  className="text-xs px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 border border-slate-700/50"
                >
                  {pref.activity.emoji} {pref.activity.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Stats */}
        <div className="card p-4">
          <h3 className="text-sm font-semibold text-white mb-3">Stats</h3>
          <div className="grid grid-cols-3 gap-3">
            <div className="text-center">
              <div className="flex items-center justify-center mb-1">
                <CalendarCheck className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-lg font-bold text-white">{attendedCount}</p>
              <p className="text-[10px] text-slate-500">Sessions</p>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center mb-1">
                <XCircle className="w-4 h-4 text-yellow-400" />
              </div>
              <p className="text-lg font-bold text-white">{cancelRate}%</p>
              <p className="text-[10px] text-slate-500">Cancel Rate</p>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center mb-1">
                <Award className="w-4 h-4 text-blue-400" />
              </div>
              <p className="text-lg font-bold text-white">
                {displayProfile.reliabilityScore}
              </p>
              <p className="text-[10px] text-slate-500">Reliability</p>
            </div>
          </div>
        </div>

        {/* Photo grid */}
        <div className="card p-4">
          <h3 className="text-sm font-semibold text-white mb-3">Photos</h3>
          {profile?.photoPosts && profile.photoPosts.length > 0 ? (
            <div className="grid grid-cols-3 gap-2">
              {profile.photoPosts.map((photo) => (
                <div
                  key={photo.id}
                  className="aspect-square rounded-xl bg-slate-800 overflow-hidden"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.imageUrl}
                    alt={photo.caption || ""}
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center py-6">
              <button className="w-14 h-14 rounded-xl bg-slate-800 border border-slate-700 border-dashed flex items-center justify-center mb-2">
                <Camera className="w-5 h-5 text-slate-500" />
              </button>
              <p className="text-xs text-slate-500">Add photos</p>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

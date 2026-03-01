"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, Loader2, CalendarCheck, Award } from "lucide-react";
import toast from "react-hot-toast";
import api from "@/lib/api";
import ReliabilityBadge from "@/components/ReliabilityBadge";

interface OtherProfile {
  id: string;
  firstName: string;
  lastName: string;
  bio?: string | null;
  avatarUrl?: string | null;
  planTier: string;
  reliabilityScore: number;
  reliabilityBadge: "GREEN" | "YELLOW" | "RED";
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

export default function OtherProfilePage() {
  const params = useParams();
  const router = useRouter();
  const userId = params.id as string;

  const [profile, setProfile] = useState<OtherProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async () => {
    try {
      const resp = await api.get<{ profile: OtherProfile }>(`/profile/${userId}`);
      setProfile(resp.profile);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load profile"
      );
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  if (loading) {
    return (
      <div className="max-w-md mx-auto px-4 pt-6 flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-md mx-auto px-4 pt-6">
        <button
          onClick={() => router.back()}
          className="tap-target w-10 h-10 flex items-center justify-center rounded-xl bg-slate-900 border border-slate-800 mb-6"
        >
          <ArrowLeft className="w-5 h-5 text-slate-400" />
        </button>
        <p className="text-center text-slate-500">Profile not found</p>
      </div>
    );
  }

  const planColors: Record<string, string> = {
    FREE: "bg-slate-700 text-slate-300",
    PRO: "bg-blue-500/15 text-blue-400",
    MAX: "bg-purple-500/15 text-purple-400",
  };

  return (
    <div className="max-w-md mx-auto px-4 pt-6 pb-4">
      {/* Back */}
      <button
        onClick={() => router.back()}
        className="tap-target w-10 h-10 flex items-center justify-center rounded-xl bg-slate-900 border border-slate-800 mb-6"
      >
        <ArrowLeft className="w-5 h-5 text-slate-400" />
      </button>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-4"
      >
        {/* Avatar + name */}
        <div className="card p-5 flex flex-col items-center">
          <div className="w-20 h-20 rounded-full bg-slate-700 flex items-center justify-center text-2xl font-bold text-slate-300 overflow-hidden mb-3">
            {profile.avatarUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={profile.avatarUrl}
                alt=""
                className="w-20 h-20 rounded-full object-cover"
              />
            ) : (
              `${profile.firstName[0]}${profile.lastName[0]}`
            )}
          </div>

          <h2 className="text-lg font-bold text-white">
            {profile.firstName} {profile.lastName}
          </h2>

          <div className="flex items-center gap-2 mt-2">
            <ReliabilityBadge
              badge={profile.reliabilityBadge}
              score={profile.reliabilityScore}
              size="sm"
            />
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                planColors[profile.planTier] || planColors.FREE
              }`}
            >
              {profile.planTier}
            </span>
          </div>
        </div>

        {/* Bio */}
        {profile.bio && (
          <div className="card p-4">
            <h3 className="text-sm font-semibold text-white mb-1">About</h3>
            <p className="text-sm text-slate-400">{profile.bio}</p>
          </div>
        )}

        {/* Activity tags */}
        {profile.preferences && profile.preferences.length > 0 && (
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
          <div className="grid grid-cols-2 gap-3">
            <div className="text-center">
              <div className="flex items-center justify-center mb-1">
                <CalendarCheck className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-lg font-bold text-white">
                {profile._count?.participants || 0}
              </p>
              <p className="text-[10px] text-slate-500">Sessions</p>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center mb-1">
                <Award className="w-4 h-4 text-blue-400" />
              </div>
              <p className="text-lg font-bold text-white">
                {profile.reliabilityScore}
              </p>
              <p className="text-[10px] text-slate-500">Reliability</p>
            </div>
          </div>
        </div>

        {/* Photos */}
        {profile.photoPosts && profile.photoPosts.length > 0 && (
          <div className="card p-4">
            <h3 className="text-sm font-semibold text-white mb-3">Photos</h3>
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
          </div>
        )}
      </motion.div>
    </div>
  );
}

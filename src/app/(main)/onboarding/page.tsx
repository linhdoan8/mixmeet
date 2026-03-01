"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import api from "@/lib/api";
import ActivityGrid from "@/components/ActivityGrid";
import AvailabilityGrid, {
  type AvailabilitySlot,
} from "@/components/AvailabilityGrid";

interface ActivityItem {
  id: string;
  name: string;
  emoji: string;
}

const VIBE_OPTIONS = [
  { value: "CHILL", label: "Chill", emoji: "😌" },
  { value: "COMPETITIVE", label: "Competitive", emoji: "🔥" },
  { value: "SOCIAL", label: "Social", emoji: "🎉" },
  { value: "DEEP_TALK", label: "Deep Talk", emoji: "💭" },
];

const SKILL_OPTIONS = [
  { value: "BEGINNER", label: "Beginner" },
  { value: "INTERMEDIATE", label: "Intermediate" },
  { value: "ADVANCED", label: "Advanced" },
];

const TOTAL_STEPS = 4;

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [activitiesLoading, setActivitiesLoading] = useState(true);

  // Step 1: Activities
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [selectedActivities, setSelectedActivities] = useState<Set<string>>(
    new Set()
  );

  // Step 2: Availability
  const [availability, setAvailability] = useState<AvailabilitySlot[]>([]);

  // Step 3: Vibe + Skill per activity
  const [activityPrefs, setActivityPrefs] = useState<
    Record<string, { vibe: string; skill: string }>
  >({});

  useEffect(() => {
    const fetchActivities = async () => {
      try {
        // Fetch from activities API (no auth required)
        const data = await api.get<ActivityItem[]>("/activities").catch(() => null);
        if (data && Array.isArray(data) && data.length > 0) {
          setActivities(data);
        } else {
          setActivities([]);
        }
      } catch {
        setActivities([]);
      } finally {
        setActivitiesLoading(false);
      }
    };

    fetchActivities();
  }, []);

  const toggleActivity = useCallback((id: string) => {
    setSelectedActivities((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const toggleSlot = useCallback((slot: AvailabilitySlot) => {
    setAvailability((prev) => {
      const exists = prev.some(
        (s) =>
          s.day === slot.day &&
          s.startHour === slot.startHour &&
          s.endHour === slot.endHour
      );
      if (exists) {
        return prev.filter(
          (s) =>
            !(
              s.day === slot.day &&
              s.startHour === slot.startHour &&
              s.endHour === slot.endHour
            )
        );
      }
      return [...prev, slot];
    });
  }, []);

  const updateActivityPref = (
    activityId: string,
    field: "vibe" | "skill",
    value: string
  ) => {
    setActivityPrefs((prev) => ({
      ...prev,
      [activityId]: {
        ...prev[activityId],
        [field]: value,
      },
    }));
  };

  const canProceed = () => {
    switch (step) {
      case 1:
        return selectedActivities.size >= 1;
      case 2:
        return availability.length >= 1;
      case 3:
        return true;
      default:
        return true;
    }
  };

  const handleNext = () => {
    if (step < TOTAL_STEPS) {
      setStep(step + 1);
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const handleFinish = async () => {
    setLoading(true);
    try {
      // Save each preference individually
      const activityIds = Array.from(selectedActivities);
      for (const activityId of activityIds) {
        await api.post("/preferences", {
          activityId,
          skillLevel: activityPrefs[activityId]?.skill || "BEGINNER",
          vibeTags: activityPrefs[activityId]?.vibe
            ? [activityPrefs[activityId].vibe]
            : ["SOCIAL"],
          availability,
        });
      }
      toast.success("Preferences saved! Let's find you a group.");
      router.replace("/home");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to save preferences. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const selectedActivityList = activities.filter((a) =>
    selectedActivities.has(a.id)
  );

  return (
    <div className="min-h-dvh bg-slate-950">
      <div className="max-w-md mx-auto px-4 pt-6 pb-8 flex flex-col min-h-dvh">
        {/* Progress bar */}
        <div className="flex items-center gap-2 mb-6">
          {step > 1 && (
            <button
              onClick={handleBack}
              className="tap-target w-10 h-10 flex items-center justify-center rounded-xl bg-slate-900 border border-slate-800 flex-shrink-0"
            >
              <ArrowLeft className="w-4 h-4 text-slate-400" />
            </button>
          )}
          <div className="flex-1 flex gap-1.5">
            {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
              <div
                key={i}
                className="flex-1 h-1 rounded-full overflow-hidden bg-slate-800"
              >
                <motion.div
                  className="h-full bg-emerald-500 rounded-full"
                  initial={false}
                  animate={{ width: i < step ? "100%" : "0%" }}
                  transition={{ duration: 0.3 }}
                />
              </div>
            ))}
          </div>
          <span className="text-xs text-slate-500 flex-shrink-0 ml-2">
            {step}/{TOTAL_STEPS}
          </span>
        </div>

        {/* Step content */}
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="flex-1"
            >
              <h2 className="text-xl font-bold text-white mb-1">
                Pick your activities
              </h2>
              <p className="text-sm text-slate-400 mb-6">
                Choose at least one activity you enjoy. We will match you with
                people who share your interests.
              </p>

              {activitiesLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
                </div>
              ) : (
                <ActivityGrid
                  activities={activities}
                  selected={selectedActivities}
                  onToggle={toggleActivity}
                />
              )}

              {selectedActivities.size > 0 && (
                <p className="text-xs text-emerald-400 mt-3">
                  {selectedActivities.size} selected
                </p>
              )}
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="flex-1"
            >
              <h2 className="text-xl font-bold text-white mb-1">
                Set your availability
              </h2>
              <p className="text-sm text-slate-400 mb-6">
                Tap the time slots when you are free. We will schedule sessions
                when most people overlap.
              </p>

              <AvailabilityGrid
                selected={availability}
                onToggle={toggleSlot}
              />

              {availability.length > 0 && (
                <p className="text-xs text-emerald-400 mt-3">
                  {availability.length} slots selected
                </p>
              )}
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="flex-1 overflow-y-auto"
            >
              <h2 className="text-xl font-bold text-white mb-1">
                Your vibe & skill
              </h2>
              <p className="text-sm text-slate-400 mb-6">
                Set your preferred vibe and skill level for each activity. This
                helps us find the best matches.
              </p>

              <div className="flex flex-col gap-4">
                {selectedActivityList.map((activity) => {
                  const prefs = activityPrefs[activity.id] || {
                    vibe: "",
                    skill: "",
                  };
                  return (
                    <div key={activity.id} className="card p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="text-xl">{activity.emoji}</span>
                        <h3 className="text-sm font-semibold text-white">
                          {activity.name}
                        </h3>
                      </div>

                      {/* Vibe */}
                      <p className="text-[11px] text-slate-500 mb-1.5">Vibe</p>
                      <div className="flex flex-wrap gap-1.5 mb-3">
                        {VIBE_OPTIONS.map((v) => (
                          <button
                            key={v.value}
                            type="button"
                            onClick={() =>
                              updateActivityPref(activity.id, "vibe", v.value)
                            }
                            className={`text-xs px-2.5 py-1.5 rounded-lg border tap-target transition-all ${
                              prefs.vibe === v.value
                                ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-400"
                                : "bg-slate-800/50 border-slate-700/50 text-slate-400"
                            }`}
                          >
                            {v.emoji} {v.label}
                          </button>
                        ))}
                      </div>

                      {/* Skill */}
                      <p className="text-[11px] text-slate-500 mb-1.5">
                        Skill level
                      </p>
                      <div className="flex gap-1.5">
                        {SKILL_OPTIONS.map((s) => (
                          <button
                            key={s.value}
                            type="button"
                            onClick={() =>
                              updateActivityPref(activity.id, "skill", s.value)
                            }
                            className={`text-xs px-2.5 py-1.5 rounded-lg border flex-1 tap-target transition-all ${
                              prefs.skill === s.value
                                ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-400"
                                : "bg-slate-800/50 border-slate-700/50 text-slate-400"
                            }`}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {step === 4 && (
            <motion.div
              key="step4"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.4 }}
              className="flex-1 flex flex-col items-center justify-center text-center"
            >
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{
                  type: "spring",
                  stiffness: 300,
                  damping: 20,
                  delay: 0.2,
                }}
                className="w-20 h-20 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mb-6"
              >
                <Check className="w-9 h-9 text-emerald-400" />
              </motion.div>
              <h2 className="text-2xl font-bold text-white mb-2">
                You are all set!
              </h2>
              <p className="text-sm text-slate-400 max-w-[280px]">
                We will match you with a group this week based on your
                preferences. Check back soon!
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom actions */}
        <div className="mt-6 flex flex-col gap-2.5">
          {step < TOTAL_STEPS ? (
            <button
              onClick={handleNext}
              disabled={!canProceed()}
              className="btn-gradient w-full gap-2"
            >
              Continue
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={handleFinish}
              disabled={loading}
              className="btn-gradient w-full"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Go to My Week"
              )}
            </button>
          )}

          {step === 1 && (
            <button
              onClick={() => router.replace("/home")}
              className="text-xs text-slate-500 py-2 tap-target"
            >
              Skip for now
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

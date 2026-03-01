"use client";

import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Sparkles, Users, ShieldCheck, ArrowRight } from "lucide-react";

const features = [
  {
    icon: Sparkles,
    title: "Smart Matching",
    description:
      "Our algorithm groups you with compatible people based on activity preferences, skill level, and vibe.",
  },
  {
    icon: Users,
    title: "Activity-Based",
    description:
      "No awkward coffee dates. Meet through basketball, board games, hiking, cooking classes, and more.",
  },
  {
    icon: ShieldCheck,
    title: "Reliability Score",
    description:
      "Everyone has a visible reliability score. Show up, build trust, unlock better groups.",
  },
];

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.3,
    },
  },
};

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" as const } },
};

export default function LandingPage() {
  const router = useRouter();

  return (
    <div className="min-h-dvh bg-slate-950 relative overflow-hidden">
      {/* Background gradient decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute top-1/3 -left-20 w-60 h-60 rounded-full bg-emerald-500/5 blur-3xl" />
        <div className="absolute bottom-20 right-10 w-40 h-40 rounded-full bg-teal-500/10 blur-3xl" />
      </div>

      <div className="relative max-w-md mx-auto px-4 py-12 flex flex-col min-h-dvh">
        {/* Hero */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="text-center pt-8 pb-6"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            Now in beta
          </div>

          <h1 className="text-4xl font-bold tracking-tight mb-3">
            <span className="bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent">
              MixMeet
            </span>
          </h1>

          <p className="text-lg text-slate-300 leading-relaxed max-w-xs mx-auto">
            Meet people through activities, not profiles
          </p>
        </motion.div>

        {/* Feature Cards */}
        <motion.div
          variants={container}
          initial="hidden"
          animate="show"
          className="flex flex-col gap-3 mt-4 mb-8"
        >
          {features.map((feature) => (
            <motion.div
              key={feature.title}
              variants={item}
              className="card flex items-start gap-3 p-4"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                <feature.icon className="w-5 h-5 text-emerald-400" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-white mb-0.5">
                  {feature.title}
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* CTA Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.7 }}
          className="mt-auto flex flex-col gap-3 pb-8"
        >
          <button
            onClick={() => router.push("/signup")}
            className="btn-gradient w-full text-base gap-2"
          >
            Get Started
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => router.push("/login")}
            className="btn-secondary w-full text-base"
          >
            Log In
          </button>
          <p className="text-center text-xs text-slate-500 mt-2">
            Free to join. No credit card required.
          </p>
        </motion.div>
      </div>
    </div>
  );
}

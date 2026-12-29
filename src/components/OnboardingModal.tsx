"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Sparkles, User, X } from "lucide-react";
import { useWardrobe } from "@/lib/store";
import { VIBES, type Vibe } from "@/lib/types";
import { cn } from "@/lib/utils";
import { springSnappy } from "./MotionPrimitives";

export function OnboardingModal() {
  const { hydrated, profile, updateProfile, refreshWeather, user } = useWardrobe();
  const [name, setName] = useState("");
  const [city, setCity] = useState(profile.city || "Mumbai");
  const [vibes, setVibes] = useState<Vibe[]>(profile.preferredVibes || ["minimal"]);

  const show = hydrated && !profile.onboardingDone;

  const toggleVibe = (v: Vibe) => {
    setVibes((prev) =>
      prev.includes(v)
        ? prev.length > 1
          ? prev.filter((x) => x !== v)
          : prev
        : [...prev, v]
    );
  };

  const finish = async () => {
    const cleanCity = city.trim() || "Mumbai";
    updateProfile({
      name: name.trim(),
      city: cleanCity,
      preferredVibes: vibes,
      onboardingDone: true,
    });
    await refreshWeather(cleanCity);
  };

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={springSnappy}
            className="relative w-full max-w-md rounded-[32px] bg-[var(--bg-surface)] border border-[var(--line)] p-6 sm:p-7 space-y-5 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => updateProfile({ onboardingDone: true })}
              aria-label="Close setup"
              className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[var(--bg-studio)] hover:bg-[var(--bg-stone)] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={2.2} />
            </button>

            <div className="space-y-2 pr-10">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--volt)] text-[#111110] font-mono text-[10px] font-semibold uppercase tracking-[0.08em]">
                <Sparkles className="w-3 h-3" />
                Welcome to Klozt.
              </span>
              <h2 className="font-display text-[30px] font-bold tracking-[-0.04em] leading-[1.06]">
                Set up your wardrobe.
              </h2>
            </div>

            <div className="space-y-3.5">
              <div className="space-y-1">
                <label className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                  First Name
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your first name"
                  className="w-full h-11 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[14px] focus:outline-none focus:border-[var(--ink)]"
                />
              </div>

              <div className="space-y-1">
                <label className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                  City
                </label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Mumbai, Delhi, London..."
                  className="w-full h-11 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[14px] focus:outline-none focus:border-[var(--ink)]"
                />
              </div>

              <div className="space-y-2">
                <label className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                  Style Vibes
                </label>
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1 snap-x">
                  {VIBES.map((v) => (
                    <button
                      key={v.value}
                      type="button"
                      onClick={() => toggleVibe(v.value)}
                      className={cn(
                        "px-3.5 py-1.5 rounded-full text-[12px] font-medium whitespace-nowrap snap-start shrink-0 cursor-pointer transition-colors",
                        vibes.includes(v.value)
                          ? "bg-[var(--ink)] text-[var(--bg-canvas)]"
                          : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                      )}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={finish}
                className="w-full h-12 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[14px] font-medium flex items-center justify-center gap-2 cursor-pointer"
              >
                Enter Klozt
                <ArrowRight className="w-4 h-4 text-[var(--volt)]" />
              </button>

              {!user && (
                <Link
                  href="/login"
                  onClick={() => void finish()}
                  className="w-full h-10 rounded-full bg-[var(--bg-studio)] text-[var(--ink)] text-[12px] font-medium flex items-center justify-center gap-2"
                >
                  <User className="w-3.5 h-3.5" />
                  Sign In
                </Link>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

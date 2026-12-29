"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Cloud, Sparkles, X } from "lucide-react";
import { useWardrobe } from "@/lib/store";
import { VIBES, type UserProfile, type Vibe } from "@/lib/types";
import { cn } from "@/lib/utils";
import { springSnappy } from "./MotionPrimitives";

export function OnboardingModal() {
  const { hydrated, profile, updateProfile, refreshWeather, user } = useWardrobe();
  const [name, setName] = useState("");
  const [city, setCity] = useState(profile.city || "Mumbai");
  const [currency, setCurrency] = useState<UserProfile["currency"]>(profile.currency || "INR");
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
      name: name.trim() || "Friend",
      city: cleanCity,
      currency,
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
                Set up your digital closet.
              </h2>
              <p className="text-[13px] text-[var(--ink-muted)]">
                Personalize weather-aware AI outfit picks in 15 seconds.
              </p>
            </div>

            <div className="space-y-3.5">
              <div className="space-y-1">
                <label className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                  Your Name
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="What should Klozt call you?"
                  className="w-full h-11 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[14px] focus:outline-none focus:border-[var(--ink)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                    City (Weather)
                  </label>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Mumbai, Delhi, NYC..."
                    className="w-full h-11 px-3.5 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px] focus:outline-none focus:border-[var(--ink)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                    Currency
                  </label>
                  <select
                    value={currency}
                    onChange={(e) =>
                      setCurrency(e.target.value as UserProfile["currency"])
                    }
                    className="w-full h-11 px-3 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px]"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                  Your Style Vibes
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {VIBES.map((v) => (
                    <button
                      key={v.value}
                      type="button"
                      onClick={() => toggleVibe(v.value)}
                      className={cn(
                        "px-3 py-1.5 rounded-full text-[12px] font-medium cursor-pointer transition-colors",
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
                Enter My Closet
                <ArrowRight className="w-4 h-4 text-[var(--volt)]" />
              </button>

              {!user && (
                <Link
                  href="/login"
                  onClick={() => void finish()}
                  className="w-full h-10 rounded-full bg-[var(--bg-studio)] text-[var(--ink)] text-[12px] font-medium flex items-center justify-center gap-2"
                >
                  <Cloud className="w-3.5 h-3.5 text-[var(--cobalt)]" />
                  Sign In / Enable Cloud Sync
                </Link>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

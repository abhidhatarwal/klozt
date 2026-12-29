"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Sparkles, X } from "lucide-react";
import type { UserProfile, WardrobeItem, WearLog } from "@/lib/types";
import { costPerWear, formatMoney } from "@/lib/utils";
import { editorialEase } from "./MotionPrimitives";

interface WrappedModalProps {
  open: boolean;
  onClose: () => void;
  items: WardrobeItem[];
  wearLogs: WearLog[];
  profile: UserProfile;
}

export function WrappedModal({
  open,
  onClose,
  items,
  wearLogs,
  profile,
}: WrappedModalProps) {
  const [slide, setSlide] = useState(0);

  const stats = useMemo(() => {
    const active = items.filter((i) => !i.archived);
    const totalWears = active.reduce((s, i) => s + i.wearCount, 0);
    const totalValue = active.reduce((s, i) => s + (i.price || 0), 0);
    const resaleEarned = items.reduce((s, i) => s + (i.resalePrice || 0), 0);
    const mvp = [...active].sort((a, b) => b.wearCount - a.wearCount)[0];
    const bestValue = [...active]
      .filter((i) => i.price > 0)
      .sort((a, b) => costPerWear(a.price, a.wearCount) - costPerWear(b.price, b.wearCount))[0];

    const topColor = active[0]?.primaryColor ?? "Neutral";
    const vibePersona =
      profile.preferredVibes[0] === "baggy"
        ? "Volume Curator"
        : profile.preferredVibes[0] === "quiet-luxury"
          ? "Quiet Architect"
          : profile.preferredVibes[0] === "street"
            ? "Off-Duty Icon"
            : "Clean Minimalist";

    return {
      count: active.length,
      totalWears,
      totalValue,
      netSpend: Math.max(0, totalValue - resaleEarned),
      mvp,
      bestValue,
      topColor,
      logsCount: wearLogs.length,
      vibePersona,
      swatches: active.slice(0, 6).map((i) => i.colorHex),
    };
  }, [items, profile.preferredVibes, wearLogs.length]);

  const slides = [
    {
      bg: "bg-[#111110] text-white",
      kicker: "Klozt Wrapped",
      headline: `Your Style Era:\n${stats.vibePersona}`,
      sub: `${stats.count} curated pieces · ${stats.totalWears} total wears logged across your rotation.`,
      accent: (
        <div className="flex items-center justify-center -space-x-2 pt-4">
          {stats.swatches.map((hex, i) => (
            <span
              key={i}
              className="w-11 h-11 rounded-full border-2 border-[#111110]"
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
      ),
    },
    {
      bg: "bg-[#D7F25A] text-[#111110]",
      kicker: "Most Worn MVP",
      headline: stats.mvp ? stats.mvp.name : "Start Logging",
      sub: stats.mvp
        ? `Worn ${stats.mvp.wearCount} times — your absolute daily uniform.`
        : "Log a few outfits to crown your top piece.",
      accent: stats.mvp ? (
        <img
          src={stats.mvp.imageUrl}
          alt={stats.mvp.name}
          className="w-48 h-48 mx-auto rounded-[28px] object-cover border-2 border-[#111110]/15 shadow-xl mt-4"
        />
      ) : null,
    },
    {
      bg: "bg-[#2544FF] text-white",
      kicker: "Smartest Buy",
      headline: stats.bestValue
        ? `${formatMoney(costPerWear(stats.bestValue.price, stats.bestValue.wearCount), profile.currency)}/wear`
        : "Zero Waste",
      sub: stats.bestValue
        ? `${stats.bestValue.name} paid for itself quickly. Net archive spend: ${formatMoney(stats.netSpend, profile.currency)}.`
        : `Total archive value: ${formatMoney(stats.totalValue, profile.currency)}.`,
      accent: (
        <div className="mt-4 px-5 py-2.5 rounded-full bg-white/15 font-mono text-[12px] inline-block">
          ARCHIVE VALUE · {formatMoney(stats.totalValue, profile.currency)}
        </div>
      ),
    },
  ];

  const current = slides[slide];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[85] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92 }}
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-sm aspect-[9/15] max-h-[82vh] rounded-[36px] p-7 flex flex-col justify-between shadow-2xl overflow-hidden transition-colors duration-500 ${current.bg}`}
          >
            {/* Progress Bars */}
            <div className="space-y-4">
              <div className="flex items-center gap-1.5">
                {slides.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSlide(i)}
                    className="h-1 flex-1 rounded-full bg-current/25 overflow-hidden cursor-pointer"
                    aria-label={`Slide ${i + 1}`}
                  >
                    <span
                      className={`block h-full bg-current transition-all duration-300 ${
                        i <= slide ? "w-full" : "w-0"
                      }`}
                    />
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] opacity-80 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3" />
                  {current.kicker}
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-8 h-8 rounded-full bg-current/15 flex items-center justify-center cursor-pointer"
                  aria-label="Close wrapped"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <AnimatePresence mode="wait">
              <motion.div
                key={slide}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.34, ease: editorialEase }}
                className="text-center space-y-4"
              >
                <h2 className="font-display text-[32px] font-bold tracking-[-0.04em] leading-[1.06] whitespace-pre-line">
                  {current.headline}
                </h2>
                <p className="text-[14px] opacity-85 leading-relaxed max-w-[260px] mx-auto">
                  {current.sub}
                </p>
                {current.accent}
              </motion.div>
            </AnimatePresence>

            {/* Controls */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSlide((s) => Math.max(0, s - 1))}
                disabled={slide === 0}
                className="w-11 h-11 rounded-full bg-current/15 flex items-center justify-center disabled:opacity-25 cursor-pointer"
                aria-label="Previous slide"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="font-mono text-[11px] uppercase tracking-[0.08em] opacity-75">
                {slide + 1} / {slides.length}
              </span>
              <button
                type="button"
                onClick={() =>
                  slide < slides.length - 1 ? setSlide((s) => s + 1) : onClose()
                }
                className="w-11 h-11 rounded-full bg-current/15 flex items-center justify-center cursor-pointer"
                aria-label="Next slide"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

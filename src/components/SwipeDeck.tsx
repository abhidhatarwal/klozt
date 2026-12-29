"use client";

import React, { useState } from "react";
import { motion, useMotionValue, useTransform } from "framer-motion";
import { Bookmark, Check, RefreshCw, X } from "lucide-react";
import type { SuggestedOutfit, WardrobeItem } from "@/lib/types";
import { OutfitCollage } from "./OutfitCollage";

interface SwipeDeckProps {
  outfits: SuggestedOutfit[];
  items: WardrobeItem[];
  onSave: (outfit: SuggestedOutfit) => void;
  onSkip: (outfit: SuggestedOutfit) => void;
  onWear: (outfit: SuggestedOutfit) => void;
  onExhausted: () => void;
}

export function SwipeDeck({
  outfits,
  items,
  onSave,
  onSkip,
  onWear,
  onExhausted,
}: SwipeDeckProps) {
  const [index, setIndex] = useState(0);
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 220], [-14, 14]);
  const likeOpacity = useTransform(x, [30, 120], [0, 1]);
  const skipOpacity = useTransform(x, [-120, -30], [1, 0]);

  const current = outfits[index];
  const next = outfits[index + 1];

  if (!current) {
    return (
      <div className="max-w-md mx-auto rounded-[32px] bg-[var(--bg-surface)] border border-dashed border-[var(--line-strong)] p-12 text-center space-y-4">
        <p className="font-display text-[24px] font-semibold">All caught up</p>
        <p className="text-[13px] text-[var(--ink-muted)]">
          Generate a fresh batch of tailored looks to keep swiping.
        </p>
        <button
          type="button"
          onClick={() => {
            setIndex(0);
            onExhausted();
          }}
          className="h-11 px-5 rounded-full bg-[var(--ink)] text-white text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4 text-[var(--volt)]" />
          Fresh Deck
        </button>
      </div>
    );
  }

  const resolveItems = (o: SuggestedOutfit) =>
    o.itemIds
      .map((id) => items.find((i) => i.id === id))
      .filter((x): x is WardrobeItem => Boolean(x));

  const advance = (dir: "save" | "skip") => {
    if (dir === "save") onSave(current);
    else onSkip(current);
    setIndex((i) => i + 1);
    x.set(0);
  };

  return (
    <div className="max-w-md mx-auto space-y-3.5">
      <div className="relative h-[420px] sm:h-[460px]">
        {/* Back preview card */}
        {next && (
          <div className="absolute inset-0 scale-[0.95] translate-y-3 opacity-60 rounded-[30px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 pointer-events-none">
            <OutfitCollage items={resolveItems(next)} className="h-[260px]" />
          </div>
        )}

        {/* Active draggable card */}
        <motion.div
          key={`${current.name}-${index}`}
          style={{ x, rotate }}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          onDragEnd={(_, info) => {
            if (info.offset.x > 105) advance("save");
            else if (info.offset.x < -105) advance("skip");
          }}
          whileTap={{ cursor: "grabbing" }}
          className="relative h-full rounded-[32px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 flex flex-col gap-3.5 shadow-[0_20px_50px_rgba(17,17,16,0.12)] cursor-grab select-none"
        >
          {/* Swipe badges */}
          <motion.span
            style={{ opacity: likeOpacity }}
            className="absolute top-6 left-6 z-20 px-4 py-1.5 rounded-full bg-[var(--volt)] text-[#111110] font-mono text-[12px] font-bold tracking-[0.08em] uppercase -rotate-6 shadow"
          >
            SAVE ✦
          </motion.span>
          <motion.span
            style={{ opacity: skipOpacity }}
            className="absolute top-6 right-6 z-20 px-4 py-1.5 rounded-full bg-[#111110] text-white font-mono text-[12px] font-bold tracking-[0.08em] uppercase rotate-6 shadow"
          >
            SKIP
          </motion.span>

          <OutfitCollage items={resolveItems(current)} className="h-[260px] sm:h-[290px]" />

          <div className="px-1 space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[22px] font-semibold tracking-[-0.03em]">
                {current.name}
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--volt)] text-[#111110] font-mono text-[10px] font-semibold">
                {current.score}%
              </span>
            </div>
            <p className="text-[12px] text-[var(--ink-muted)] line-clamp-2">
              {current.reasoning}
            </p>
          </div>

          <p className="mt-auto text-center font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-subtle)]">
            Swipe left to skip · Swipe right to save
          </p>
        </motion.div>
      </div>

      {/* Explicit Action Buttons */}
      <div className="flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={() => advance("skip")}
          className="w-14 h-14 rounded-full bg-[var(--bg-surface)] border border-[var(--line-strong)] flex items-center justify-center text-[var(--ink-muted)] hover:text-[#b42318] cursor-pointer shadow-sm"
          aria-label="Skip look"
        >
          <X className="w-6 h-6" />
        </button>
        <button
          type="button"
          onClick={() => {
            onWear(current);
            setIndex((i) => i + 1);
            x.set(0);
          }}
          className="h-14 px-6 rounded-full bg-[var(--ink)] text-white text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer shadow-lg"
        >
          <Check className="w-4 h-4 text-[var(--volt)]" strokeWidth={2.5} />
          Wear Now
        </button>
        <button
          type="button"
          onClick={() => advance("save")}
          className="w-14 h-14 rounded-full bg-[var(--volt)] text-[#111110] flex items-center justify-center cursor-pointer shadow-sm"
          aria-label="Save look"
        >
          <Bookmark className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

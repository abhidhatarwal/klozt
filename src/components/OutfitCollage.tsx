"use client";

import React from "react";
import { motion } from "framer-motion";
import type { WardrobeItem } from "@/lib/types";
import { cn } from "@/lib/utils";
import { springSoft } from "./MotionPrimitives";

interface OutfitCollageProps {
  items: WardrobeItem[];
  className?: string;
  interactive?: boolean;
}

/**
 * Renders a crisp editorial moodboard collage of outfit pieces.
 * Gracefully handles 2–6 garments on the studio paper canvas.
 */
export function OutfitCollage({
  items,
  className = "",
  interactive = false,
}: OutfitCollageProps) {
  const shown = items.slice(0, 5);

  if (shown.length === 0) {
    return (
      <div
        className={cn(
          "rounded-[24px] bg-[var(--bg-studio)] border border-dashed border-[var(--line-strong)] flex items-center justify-center text-[13px] text-[var(--ink-muted)] p-8",
          className
        )}
      >
        Pick pieces to compose a look
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative grid gap-2 p-2.5 rounded-[24px] bg-[var(--bg-studio)] border border-[var(--line)] overflow-hidden",
        shown.length <= 2 && "grid-cols-2",
        shown.length === 3 && "grid-cols-2 grid-rows-2",
        shown.length === 4 && "grid-cols-2 grid-rows-2",
        shown.length >= 5 && "grid-cols-6 grid-rows-2",
        className
      )}
    >
      {shown.map((item, idx) => {
        const spanClass =
          shown.length === 3 && idx === 0
            ? "row-span-2"
            : shown.length >= 5
              ? idx < 2
                ? "col-span-3"
                : "col-span-2"
              : "";

        return (
          <motion.div
            key={`${item.id}-${idx}`}
            layout
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ ...springSoft, delay: idx * 0.045 }}
            whileHover={interactive ? { scale: 1.03, zIndex: 5 } : undefined}
            className={cn(
              "relative rounded-[16px] bg-white/85 dark:bg-white/[0.06] overflow-hidden border border-black/[0.04] aspect-square p-2 flex items-center justify-center",
              shown.length === 3 && idx === 0 && "aspect-auto min-h-[200px]",
              spanClass
            )}
          >
            <img
              src={item.imageUrl}
              alt={item.name}
              className="w-full h-full object-contain"
            />
            <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-white/88 backdrop-blur-sm text-[9px] font-mono uppercase tracking-[0.04em] text-[var(--ink-muted)] max-w-[85%] truncate">
              {item.subcategory}
            </span>
          </motion.div>
        );
      })}
    </div>
  );
}

"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Check, Heart } from "lucide-react";
import { STATUS_META, type WardrobeItem } from "@/lib/types";
import { cn, costPerWear, formatMoney } from "@/lib/utils";
import { editorialEase } from "./MotionPrimitives";

interface ItemCardProps {
  item: WardrobeItem;
  currency?: "INR" | "USD" | "EUR" | "GBP";
  index?: number;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: (id: string) => void;
  onToggleFavorite?: (id: string) => void;
  compact?: boolean;
}

export function ItemCard({
  item,
  currency = "USD",
  index = 0,
  selectable = false,
  selected = false,
  onToggleSelect,
  onToggleFavorite,
  compact = false,
}: ItemCardProps) {
  const status = STATUS_META[item.status];
  const cpw = costPerWear(item.price, item.wearCount);

  const cardInner = (
    <motion.div
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.36, delay: Math.min(index * 0.035, 0.28), ease: editorialEase }}
      whileHover={{ y: -4 }}
      className={cn(
        "group relative flex flex-col rounded-[22px] bg-[var(--bg-surface)] border overflow-hidden transition-shadow duration-300",
        selected
          ? "border-[var(--ink)] ring-2 ring-[var(--volt)] shadow-[0_12px_28px_rgba(17,17,16,0.1)]"
          : "border-[var(--line)] hover:border-[var(--line-strong)] hover:shadow-[0_14px_34px_rgba(17,17,16,0.06)]"
      )}
    >
      {/* Studio Image Stage */}
      <div className={cn("relative w-full bg-[var(--bg-studio)] overflow-hidden", compact ? "aspect-square" : "aspect-[4/4.4]")}>
        <img
          src={item.imageUrl}
          alt={item.name}
          className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]"
        />

        {/* Top Left Archival Label */}
        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-white/85 backdrop-blur-sm border border-black/5 font-mono text-[10px] tracking-[0.04em] text-[var(--ink-muted)]">
          {item.code}
        </span>

        {/* Status Dot / Select Checkbox */}
        {selectable ? (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleSelect?.(item.id);
            }}
            className={cn(
              "absolute top-2.5 right-2.5 w-6 h-6 rounded-full border flex items-center justify-center transition-all",
              selected
                ? "bg-[var(--ink)] border-[var(--ink)] text-[var(--volt)] scale-105"
                : "bg-white/90 border-black/15 text-transparent"
            )}
            aria-label="Select item"
          >
            <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
          </button>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleFavorite?.(item.id);
            }}
            className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-white/85 backdrop-blur-sm border border-black/5 flex items-center justify-center transition-transform active:scale-90 hover:bg-white"
            aria-label="Toggle favorite"
          >
            <Heart
              className={cn(
                "w-3.5 h-3.5 transition-colors",
                item.favorite ? "fill-[var(--ink)] text-[var(--ink)]" : "text-[var(--ink-muted)]"
              )}
              strokeWidth={2}
            />
          </button>
        )}

        {/* Laundry Badge */}
        {item.status !== "clean" && (
          <span
            style={{ backgroundColor: status.bg, color: status.ink }}
            className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-medium flex items-center gap-1 shadow-sm"
          >
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: status.dot }} />
            {status.label}
          </span>
        )}
      </div>

      {/* Editorial Meta */}
      <div className={cn("p-3 flex flex-col gap-1", compact && "p-2.5")}>
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[13px] font-medium leading-tight tracking-[-0.01em] line-clamp-1">
            {item.name}
          </h3>
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0 mt-0.5 border border-black/15"
            style={{ backgroundColor: item.colorHex }}
            title={item.primaryColor}
          />
        </div>
        <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[var(--ink-muted)]">
          <span className="truncate">{item.brand || item.subcategory}</span>
          {item.price > 0 ? (
            <span className="shrink-0">{formatMoney(cpw, currency)}/w</span>
          ) : (
            <span className="shrink-0">{item.wearCount}w</span>
          )}
        </div>
      </div>
    </motion.div>
  );

  if (selectable) {
    return (
      <div onClick={() => onToggleSelect?.(item.id)} className="cursor-pointer">
        {cardInner}
      </div>
    );
  }

  return <Link href={`/wardrobe/${item.id}`}>{cardInner}</Link>;
}

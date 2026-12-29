"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Heart,
  Layers,
  Shuffle,
  Trash2,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import {
  OCCASIONS,
  type Category,
  type Occasion,
  type WardrobeItem,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { OutfitCollage } from "@/components/OutfitCollage";
import { PageTransition, springSnappy } from "@/components/MotionPrimitives";

const BUILDER_SLOTS: { key: Category; label: string }[] = [
  { key: "outerwear", label: "Outerwear" },
  { key: "top", label: "Top" },
  { key: "bottom", label: "Bottom" },
  { key: "shoes", label: "Shoes" },
  { key: "accessory", label: "Accessory" },
];

export default function OutfitsPage() {
  const { items, outfits, saveOutfit, updateOutfit, deleteOutfit, logWearOutfit } =
    useWardrobe();

  const [tab, setTab] = useState<"saved" | "builder">("saved");
  const [onlyFavs, setOnlyFavs] = useState(false);

  // Canvas builder state
  const [lookName, setLookName] = useState("");
  const [occasion, setOccasion] = useState<Occasion>("casual");
  const [slotIds, setSlotIds] = useState<Partial<Record<Category, string>>>({});
  const [activeSlot, setActiveSlot] = useState<Category>("top");

  const visibleOutfits = useMemo(
    () => (onlyFavs ? outfits.filter((o) => o.favorite) : outfits),
    [outfits, onlyFavs]
  );

  const selectedItems = useMemo(() => {
    return Object.values(slotIds)
      .map((id) => items.find((i) => i.id === id))
      .filter((x): x is WardrobeItem => Boolean(x));
  }, [slotIds, items]);

  const slotCandidates = useMemo(
    () => items.filter((i) => i.category === activeSlot),
    [items, activeSlot]
  );

  const handleRandomize = () => {
    const next: Partial<Record<Category, string>> = {};
    for (const s of BUILDER_SLOTS) {
      const pool = items.filter((i) => i.category === s.key);
      if (pool.length) {
        next[s.key] = pool[Math.floor(Math.random() * pool.length)].id;
      }
    }
    setSlotIds(next);
  };

  const handleSaveLook = () => {
    if (selectedItems.length < 2) return;
    saveOutfit({
      name: lookName.trim() || "Custom Capsule Look",
      itemIds: selectedItems.map((i) => i.id),
      occasion,
      vibe: "minimal",
      season: "all",
      aiReasoning: "Hand-styled mix & match combination built on your canvas.",
      score: 94,
      source: "manual",
    });
    setLookName("");
    setTab("saved");
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)] mb-1">
            Lookbook · {outfits.length} saved
          </p>
          <h1 className="font-display text-[32px] sm:text-[40px] font-semibold tracking-[-0.04em] leading-none">
            Saved Looks<span className="text-[var(--cobalt)]">.</span>
          </h1>
        </div>

        {/* Animated Segmented Control */}
        <div className="self-start sm:self-auto inline-flex p-1 rounded-full bg-[var(--bg-surface)] border border-[var(--line)]">
          {[
            { id: "saved" as const, label: "Saved Gallery" },
            { id: "builder" as const, label: "Mix & Match" },
          ].map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  "relative px-4 py-1.5 rounded-full text-[13px] font-medium transition-colors cursor-pointer",
                  active ? "text-white" : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="outfits-mode-pill"
                    transition={springSnappy}
                    className="absolute inset-0 rounded-full bg-[var(--ink)]"
                  />
                )}
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {tab === "saved" ? (
          <motion.div
            key="saved-tab"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28 }}
            className="space-y-5"
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyFavs((v) => !v)}
                className={cn(
                  "px-3.5 py-1.5 rounded-full text-[12px] font-medium border flex items-center gap-1.5 cursor-pointer transition-colors",
                  onlyFavs
                    ? "bg-[var(--ink)] text-white border-[var(--ink)]"
                    : "bg-[var(--bg-surface)] text-[var(--ink-muted)] border-[var(--line)]"
                )}
              >
                <Heart className={cn("w-3.5 h-3.5", onlyFavs && "fill-[var(--volt)] text-[var(--volt)]")} />
                Favorites Only
              </button>
            </div>

            {visibleOutfits.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {visibleOutfits.map((outfit) => {
                  const oItems = outfit.itemIds
                    .map((id) => items.find((i) => i.id === id))
                    .filter((x): x is WardrobeItem => Boolean(x));
                  return (
                    <motion.div
                      key={outfit.id}
                      layout
                      className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 flex flex-col gap-3.5"
                    >
                      <OutfitCollage items={oItems} interactive />

                      <div className="flex items-start justify-between gap-2 px-1">
                        <div>
                          <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em]">
                            {outfit.name}
                          </h2>
                          <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                            {outfit.occasion} · worn {outfit.wearCount}x ·{" "}
                            {outfit.source === "ai" ? "AI" : "Manual"}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateOutfit(outfit.id, { favorite: !outfit.favorite })
                          }
                          className="w-8 h-8 rounded-full bg-[var(--bg-studio)] flex items-center justify-center cursor-pointer"
                          aria-label="Favorite outfit"
                        >
                          <Heart
                            className={cn(
                              "w-3.5 h-3.5",
                              outfit.favorite && "fill-[var(--ink)] text-[var(--ink)]"
                            )}
                          />
                        </button>
                      </div>

                      <p className="text-[12px] text-[var(--ink-muted)] px-1 leading-relaxed">
                        {outfit.aiReasoning}
                      </p>

                      <div className="flex items-center gap-2 pt-1 mt-auto">
                        <button
                          type="button"
                          onClick={() =>
                            logWearOutfit({
                              outfitId: outfit.id,
                              outfitName: outfit.name,
                              itemIds: outfit.itemIds,
                            })
                          }
                          className="flex-1 h-10 rounded-full bg-[var(--ink)] text-white text-[13px] font-medium cursor-pointer hover:bg-[#232320] transition-colors"
                        >
                          Wear Today
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteOutfit(outfit.id)}
                          className="w-10 h-10 rounded-full bg-[var(--bg-studio)] text-[var(--ink-muted)] hover:text-[#b42318] flex items-center justify-center cursor-pointer transition-colors"
                          aria-label="Delete outfit"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-[28px] bg-[var(--bg-surface)] border border-dashed border-[var(--line-strong)] p-12 text-center space-y-3">
                <Layers className="w-7 h-7 mx-auto text-[var(--ink-subtle)]" />
                <p className="font-display text-[20px] font-semibold">
                  No looks here yet
                </p>
                <button
                  type="button"
                  onClick={() => setTab("builder")}
                  className="h-10 px-5 rounded-full bg-[var(--ink)] text-white text-[13px] font-medium cursor-pointer"
                >
                  Open Mix & Match Builder
                </button>
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="builder-tab"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            {/* Moodboard Preview */}
            <div className="lg:col-span-5 space-y-4 rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                  Live Canvas · {selectedItems.length} pieces
                </span>
                <button
                  type="button"
                  onClick={handleRandomize}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--volt)] text-[var(--ink)] text-[11px] font-medium cursor-pointer"
                >
                  <Shuffle className="w-3 h-3" />
                  Shuffle
                </button>
              </div>

              <OutfitCollage
                items={selectedItems}
                interactive
                className="min-h-[280px]"
              />

              <input
                value={lookName}
                onChange={(e) => setLookName(e.target.value)}
                placeholder="Name this fit (e.g. Friday Studio)"
                className="w-full h-11 px-4 rounded-full bg-[var(--bg-studio)] border border-[var(--line)] text-[13px] focus:outline-none focus:border-[var(--ink)]"
              />

              <div className="flex flex-wrap gap-1.5">
                {OCCASIONS.slice(0, 5).map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => setOccasion(o.value)}
                    className={cn(
                      "px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer",
                      occasion === o.value
                        ? "bg-[var(--ink)] text-white"
                        : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                    )}
                  >
                    {o.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={selectedItems.length < 2}
                onClick={handleSaveLook}
                className="w-full h-11 rounded-full bg-[var(--ink)] text-white text-[13px] font-medium flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
              >
                <Check className="w-4 h-4 text-[var(--volt)]" />
                Save Look to Archive
              </button>
            </div>

            {/* Slot Picker */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {BUILDER_SLOTS.map((slot) => {
                  const active = activeSlot === slot.key;
                  const picked = Boolean(slotIds[slot.key]);
                  return (
                    <button
                      key={slot.key}
                      type="button"
                      onClick={() => setActiveSlot(slot.key)}
                      className={cn(
                        "relative px-4 py-2 rounded-full text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors flex items-center gap-1.5",
                        active
                          ? "text-white"
                          : "bg-[var(--bg-surface)] border border-[var(--line)] text-[var(--ink-muted)]"
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="builder-slot-pill"
                          transition={springSnappy}
                          className="absolute inset-0 rounded-full bg-[var(--ink)]"
                        />
                      )}
                      <span className="relative z-10">{slot.label}</span>
                      {picked && (
                        <span className="relative z-10 w-1.5 h-1.5 rounded-full bg-[var(--volt)]" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {slotCandidates.length > 0 ? (
                  slotCandidates.map((item) => {
                    const selected = slotIds[activeSlot] === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          setSlotIds((prev) => ({
                            ...prev,
                            [activeSlot]: selected ? undefined : item.id,
                          }))
                        }
                        className={cn(
                          "group text-left rounded-[22px] bg-[var(--bg-surface)] border overflow-hidden transition-all cursor-pointer",
                          selected
                            ? "border-[var(--ink)] ring-2 ring-[var(--volt)]"
                            : "border-[var(--line)] hover:border-[var(--line-strong)]"
                        )}
                      >
                        <div className="aspect-square bg-[var(--bg-studio)] relative overflow-hidden">
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          {selected && (
                            <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[var(--ink)] text-[var(--volt)] flex items-center justify-center">
                              <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                            </span>
                          )}
                        </div>
                        <div className="p-2.5">
                          <p className="text-[12px] font-medium line-clamp-1">
                            {item.name}
                          </p>
                          <p className="font-mono text-[10px] text-[var(--ink-muted)]">
                            {item.primaryColor}
                          </p>
                        </div>
                      </button>
                    );
                  })
                ) : (
                  <div className="col-span-full rounded-[24px] bg-[var(--bg-surface)] border border-dashed border-[var(--line-strong)] p-8 text-center text-[13px] text-[var(--ink-muted)]">
                    No {activeSlot} pieces uploaded yet.
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageTransition>
  );
}

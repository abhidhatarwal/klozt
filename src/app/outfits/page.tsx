"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Heart,
  Layers,
  Move,
  Send,
  Share2,
  Shuffle,
  Trash2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import {
  OCCASIONS,
  type CanvasPlacement,
  type Category,
  type Occasion,
  type Outfit,
  type WardrobeItem,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { OutfitCollage } from "@/components/OutfitCollage";
import { ShareCardModal } from "@/components/ShareCardModal";
import { PageTransition, springSnappy } from "@/components/MotionPrimitives";

const BUILDER_SLOTS: { key: Category; label: string }[] = [
  { key: "outerwear", label: "Outerwear" },
  { key: "top", label: "Top" },
  { key: "bottom", label: "Bottom" },
  { key: "shoes", label: "Shoes" },
  { key: "accessory", label: "Accessory" },
];

const BACKDROPS: { key: "paper" | "stone" | "obsidian" | "volt"; label: string; cls: string }[] = [
  { key: "paper", label: "Paper", cls: "bg-[#F3F1EC]" },
  { key: "stone", label: "Stone", cls: "bg-[#E2DDD4]" },
  { key: "obsidian", label: "Obsidian", cls: "bg-[#141413]" },
  { key: "volt", label: "Volt", cls: "bg-[#D7F25A]" },
];

export default function OutfitsPage() {
  const { items, outfits, saveOutfit, updateOutfit, deleteOutfit, logWearOutfit } =
    useWardrobe();
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const [tab, setTab] = useState<"saved" | "builder">("saved");
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [shareTarget, setShareTarget] = useState<Outfit | null>(null);

  // Builder state (supports both auto-grid AND freeform drag moodboard!)
  const [builderMode, setBuilderMode] = useState<"freeform" | "grid">("freeform");
  const [backdrop, setBackdrop] = useState<"paper" | "stone" | "obsidian" | "volt">("paper");
  const [lookName, setLookName] = useState("");
  const [occasion, setOccasion] = useState<Occasion>("casual");
  const [slotIds, setSlotIds] = useState<Partial<Record<Category, string>>>({});
  const [placements, setPlacements] = useState<Record<string, CanvasPlacement>>({});
  const [activeSlot, setActiveSlot] = useState<Category>("top");
  const [selectedCanvasId, setSelectedCanvasId] = useState<string | null>(null);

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
    () => items.filter((i) => !i.archived && i.category === activeSlot),
    [items, activeSlot]
  );

  const placeItemDefault = (itemId: string, category: Category) => {
    const defaults: Record<Category, { x: number; y: number }> = {
      outerwear: { x: 24, y: 24 },
      top: { x: 52, y: 22 },
      bottom: { x: 46, y: 58 },
      shoes: { x: 74, y: 74 },
      accessory: { x: 22, y: 66 },
      dress: { x: 50, y: 40 },
    };
    setPlacements((prev) => ({
      ...prev,
      [itemId]: {
        itemId,
        x: defaults[category].x,
        y: defaults[category].y,
        scale: 1,
        z: Object.keys(prev).length + 1,
      },
    }));
  };

  const togglePiece = (item: WardrobeItem) => {
    const selected = slotIds[activeSlot] === item.id;
    setSlotIds((prev) => ({
      ...prev,
      [activeSlot]: selected ? undefined : item.id,
    }));
    if (!selected) {
      placeItemDefault(item.id, item.category);
      setSelectedCanvasId(item.id);
    }
  };

  const handleRandomize = () => {
    const next: Partial<Record<Category, string>> = {};
    const nextP: Record<string, CanvasPlacement> = {};
    let z = 1;
    for (const s of BUILDER_SLOTS) {
      const pool = items.filter((i) => !i.archived && i.category === s.key);
      if (pool.length) {
        const picked = pool[Math.floor(Math.random() * pool.length)];
        next[s.key] = picked.id;
        nextP[picked.id] = {
          itemId: picked.id,
          x: 22 + ((z * 19) % 52),
          y: 22 + ((z * 21) % 52),
          scale: 1,
          z: z++,
        };
      }
    }
    setSlotIds(next);
    setPlacements(nextP);
  };

  const handleSaveLook = () => {
    if (selectedItems.length < 2) return;
    saveOutfit({
      name: lookName.trim() || "Custom Moodboard",
      itemIds: selectedItems.map((i) => i.id),
      occasion,
      vibe: "minimal",
      season: "all",
      aiReasoning: "Hand-composed on the Klozt moodboard canvas.",
      score: 94,
      source: "manual",
      canvas: {
        backdrop,
        placements: selectedItems.map((i) => placements[i.id]).filter(Boolean),
      },
    });
    setLookName("");
    setTab("saved");
  };

  const scaleSelected = (delta: number) => {
    if (!selectedCanvasId) return;
    setPlacements((prev) => {
      const p = prev[selectedCanvasId];
      if (!p) return prev;
      return {
        ...prev,
        [selectedCanvasId]: {
          ...p,
          scale: Math.max(0.65, Math.min(1.65, Number((p.scale + delta).toFixed(2)))),
          z: Math.max(...Object.values(prev).map((x) => x.z), 1) + 1,
        },
      };
    });
  };

  const backdropCls = BACKDROPS.find((b) => b.key === backdrop)?.cls ?? "bg-[#F3F1EC]";

  return (
    <PageTransition className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)] mb-1">
            Lookbook · {outfits.length} saved
          </p>
          <h1 className="font-display text-[32px] sm:text-[40px] font-semibold tracking-[-0.04em] leading-none">
            Saved Looks<span className="text-[var(--cobalt)]">.</span>
          </h1>
        </div>

        <div className="self-start sm:self-auto inline-flex p-1 rounded-full bg-[var(--bg-surface)] border border-[var(--line)]">
          {[
            { id: "saved" as const, label: "Saved Gallery" },
            { id: "builder" as const, label: "Moodboard Canvas" },
          ].map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  "relative px-4 py-1.5 rounded-full text-[13px] font-medium cursor-pointer",
                  active ? "text-[var(--bg-canvas)]" : "text-[var(--ink-muted)]"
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
            className="space-y-5"
          >
            <button
              type="button"
              onClick={() => setOnlyFavs((v) => !v)}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-[12px] font-medium border flex items-center gap-1.5 cursor-pointer",
                onlyFavs
                  ? "bg-[var(--ink)] text-[var(--bg-canvas)] border-[var(--ink)]"
                  : "bg-[var(--bg-surface)] text-[var(--ink-muted)] border-[var(--line)]"
              )}
            >
              <Heart className={cn("w-3.5 h-3.5", onlyFavs && "fill-[var(--volt)] text-[var(--volt)]")} />
              Favorites Only
            </button>

            {visibleOutfits.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {visibleOutfits.map((outfit) => {
                  const oItems = outfit.itemIds
                    .map((id) => items.find((i) => i.id === id))
                    .filter((x): x is WardrobeItem => Boolean(x));
                  return (
                    <div
                      key={outfit.id}
                      className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 flex flex-col gap-3.5"
                    >
                      <OutfitCollage items={oItems} interactive />
                      <div className="flex items-start justify-between gap-2 px-1">
                        <div>
                          <h2 className="font-display text-[19px] font-semibold">
                            {outfit.name}
                          </h2>
                          <p className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                            {outfit.occasion} · worn {outfit.wearCount}x
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => updateOutfit(outfit.id, { favorite: !outfit.favorite })}
                          className="w-8 h-8 rounded-full bg-[var(--bg-studio)] flex items-center justify-center cursor-pointer"
                        >
                          <Heart className={cn("w-3.5 h-3.5", outfit.favorite && "fill-[var(--ink)]")} />
                        </button>
                      </div>
                      <p className="text-[12px] text-[var(--ink-muted)] px-1">{outfit.aiReasoning}</p>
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
                          className="flex-1 h-10 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium cursor-pointer"
                        >
                          Wear Today
                        </button>
                        <Link
                          href={`/friends?share=${outfit.id}`}
                          className="w-10 h-10 rounded-full bg-[var(--bg-studio)] flex items-center justify-center cursor-pointer"
                          aria-label="Send to friend"
                        >
                          <Send className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setShareTarget(outfit)}
                          className="w-10 h-10 rounded-full bg-[var(--bg-studio)] flex items-center justify-center cursor-pointer"
                          aria-label="Share card"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteOutfit(outfit.id)}
                          className="w-10 h-10 rounded-full bg-[var(--bg-studio)] text-[var(--ink-muted)] hover:text-[#b42318] flex items-center justify-center cursor-pointer"
                          aria-label="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-[28px] bg-[var(--bg-surface)] border border-dashed border-[var(--line-strong)] p-12 text-center space-y-3">
                <Layers className="w-7 h-7 mx-auto text-[var(--ink-subtle)]" />
                <button
                  type="button"
                  onClick={() => setTab("builder")}
                  className="h-10 px-5 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium cursor-pointer"
                >
                  Open Moodboard Canvas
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
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            {/* Interactive Canvas Stage */}
            <div className="lg:col-span-6 space-y-3 rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBuilderMode("freeform")}
                    className={cn(
                      "px-3 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 cursor-pointer",
                      builderMode === "freeform" ? "bg-[var(--ink)] text-[var(--bg-canvas)]" : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                    )}
                  >
                    <Move className="w-3 h-3" /> Freeform
                  </button>
                  <button
                    type="button"
                    onClick={() => setBuilderMode("grid")}
                    className={cn(
                      "px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer",
                      builderMode === "grid" ? "bg-[var(--ink)] text-[var(--bg-canvas)]" : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                    )}
                  >
                    Grid
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {BACKDROPS.map((b) => (
                    <button
                      key={b.key}
                      type="button"
                      onClick={() => setBackdrop(b.key)}
                      title={b.label}
                      className={cn(
                        "w-5 h-5 rounded-full border cursor-pointer",
                        b.cls,
                        backdrop === b.key ? "ring-2 ring-[var(--cobalt)] border-black/30" : "border-black/15"
                      )}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={handleRandomize}
                    className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--volt)] text-[#111110] text-[11px] font-medium cursor-pointer"
                  >
                    <Shuffle className="w-3 h-3" />
                    Shuffle
                  </button>
                </div>
              </div>

              {builderMode === "freeform" ? (
                <div
                  ref={canvasRef}
                  className={cn(
                    "relative h-[320px] sm:h-[350px] rounded-[24px] border border-[var(--line)] overflow-hidden select-none transition-colors",
                    backdropCls
                  )}
                >
                  {selectedItems.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-[13px] text-[#6f6a63] px-6 text-center">
                      Pick pieces on the right, then drag &amp; resize them freely like a moodboard.
                    </div>
                  ) : (
                    selectedItems.map((item) => {
                      const p = placements[item.id] ?? { itemId: item.id, x: 50, y: 50, scale: 1, z: 1 };
                      const isSel = selectedCanvasId === item.id;
                      return (
                        <motion.div
                          key={item.id}
                          drag
                          dragMomentum={false}
                          dragConstraints={canvasRef}
                          onPointerDown={() => setSelectedCanvasId(item.id)}
                          style={{
                            position: "absolute",
                            left: `${p.x}%`,
                            top: `${p.y}%`,
                            transform: `translate(-50%, -50%) scale(${p.scale})`,
                            zIndex: p.z,
                          }}
                          className={cn(
                            "w-32 h-32 rounded-[18px] overflow-hidden cursor-grab active:cursor-grabbing p-1.5 transition-colors flex items-center justify-center",
                            isSel ? "ring-2 ring-[var(--volt)] bg-white/10" : "hover:ring-1 hover:ring-black/15"
                          )}
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            draggable={false}
                            className="w-full h-full object-contain pointer-events-none"
                          />
                        </motion.div>
                      );
                    })
                  )}

                  {selectedCanvasId && selectedItems.length > 0 && (
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1 bg-[#111110]/90 text-white px-2.5 py-1 rounded-full shadow">
                      <button
                        type="button"
                        onClick={() => scaleSelected(-0.12)}
                        className="p-1 cursor-pointer"
                        aria-label="Shrink"
                      >
                        <ZoomOut className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono text-[10px] px-1">resize</span>
                      <button
                        type="button"
                        onClick={() => scaleSelected(0.12)}
                        className="p-1 cursor-pointer"
                        aria-label="Enlarge"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <OutfitCollage items={selectedItems} interactive className="min-h-[320px] sm:min-h-[350px]" />
              )}

              <input
                value={lookName}
                onChange={(e) => setLookName(e.target.value)}
                placeholder="Name this fit (e.g. Rainy Studio Edit)"
                className="w-full h-11 px-4 rounded-full bg-[var(--bg-studio)] border border-[var(--line)] text-[13px]"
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
                        ? "bg-[var(--ink)] text-[var(--bg-canvas)]"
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
                className="w-full h-11 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
              >
                <Check className="w-4 h-4 text-[var(--volt)]" />
                Save Look
              </button>
            </div>

            {/* Piece Picker */}
            <div className="lg:col-span-6 space-y-4">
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
                        "relative px-4 py-2 rounded-full text-[13px] font-medium whitespace-nowrap cursor-pointer flex items-center gap-1.5",
                        active ? "text-[var(--bg-canvas)]" : "bg-[var(--bg-surface)] border border-[var(--line)] text-[var(--ink-muted)]"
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
                      {picked && <span className="relative z-10 w-1.5 h-1.5 rounded-full bg-[var(--volt)]" />}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[460px] overflow-y-auto pr-0.5">
                {slotCandidates.length > 0 ? (
                  slotCandidates.map((item) => {
                    const selected = slotIds[activeSlot] === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => togglePiece(item)}
                        className={cn(
                          "group text-left rounded-[22px] bg-[var(--bg-surface)] border overflow-hidden cursor-pointer",
                          selected
                            ? "border-[var(--ink)] ring-2 ring-[var(--volt)]"
                            : "border-[var(--line)]"
                        )}
                      >
                        <div className="aspect-square bg-[#F4F2EE] relative overflow-hidden p-2 flex items-center justify-center">
                          <img src={item.imageUrl} alt={item.name} className="w-full h-full object-contain" />
                          {selected && (
                            <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#111110] text-[var(--volt)] flex items-center justify-center">
                              <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                            </span>
                          )}
                        </div>
                        <div className="p-2.5">
                          <p className="text-[12px] font-medium line-clamp-1">{item.name}</p>
                          <p className="font-mono text-[10px] text-[var(--ink-muted)]">{item.primaryColor}</p>
                        </div>
                      </button>
                    );
                  })
                ) : (
                  <div className="col-span-full rounded-[24px] bg-[var(--bg-surface)] border border-dashed border-[var(--line-strong)] p-8 text-center text-[13px] text-[var(--ink-muted)]">
                    No {activeSlot} pieces yet.
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {shareTarget && (
        <ShareCardModal
          open={Boolean(shareTarget)}
          onClose={() => setShareTarget(null)}
          title={shareTarget.name}
          subtitle={shareTarget.occasion}
          items={shareTarget.itemIds
            .map((id) => items.find((i) => i.id === id))
            .filter((x): x is WardrobeItem => Boolean(x))}
          score={shareTarget.score}
          reasoning={shareTarget.aiReasoning}
        />
      )}
    </PageTransition>
  );
}

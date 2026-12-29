"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bookmark,
  Check,
  LayoutGrid,
  RefreshCw,
  Send,
  Share2,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import {
  OCCASIONS,
  VIBES,
  type Occasion,
  type SuggestedOutfit,
  type Vibe,
} from "@/lib/types";
import { cn, formatTemp } from "@/lib/utils";
import { OutfitCollage } from "@/components/OutfitCollage";
import { SwipeDeck } from "@/components/SwipeDeck";
import { ShareCardModal } from "@/components/ShareCardModal";
import {
  editorialEase,
  PageTransition,
  springSnappy,
} from "@/components/MotionPrimitives";

const QUICK_REFINES = [
  "Make it warmer",
  "More minimal",
  "Darker palette",
  "Comfy & baggy",
  "Elevated dinner",
];

function StylistInner() {
  const searchParams = useSearchParams();
  const {
    items,
    outfits,
    profile,
    weather,
    feedback,
    saveOutfit,
    logWearOutfit,
    recordFeedback,
    showToast,
  } = useWardrobe();

  const [viewMode, setViewMode] = useState<"grid" | "swipe">("grid");
  const [occasion, setOccasion] = useState<Occasion>("casual");
  const [vibe, setVibe] = useState<Vibe>(profile.preferredVibes[0] ?? "minimal");
  const [tempC, setTempC] = useState<number>(weather?.tempC ?? 17);
  const [mustIncludeId, setMustIncludeId] = useState<string | null>(
    searchParams.get("include")
  );
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [engine, setEngine] = useState<"ai" | "smart-local">("smart-local");
  const [results, setResults] = useState<SuggestedOutfit[]>([]);
  const [wornSig, setWornSig] = useState<string | null>(null);
  const [shareOutfit, setShareOutfit] = useState<SuggestedOutfit | null>(null);
  const [seed, setSeed] = useState(1);

  useEffect(() => {
    if (weather?.tempC !== undefined) setTempC(weather.tempC);
  }, [weather?.tempC]);

  const mustIncludeItem = useMemo(
    () => items.find((i) => i.id === mustIncludeId) ?? null,
    [items, mustIncludeId]
  );

  const generate = async (customSeed?: number, promptOverride?: string) => {
    if (items.length < 2) return;
    setLoading(true);
    setWornSig(null);
    const nextSeed = customSeed ?? seed + Math.floor(Math.random() * 50) + 1;
    setSeed(nextSeed);
    const activePrompt = promptOverride !== undefined ? promptOverride : prompt;

    try {
      const res = await fetch("/api/ai/stylist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items,
          occasion,
          vibe,
          tempC,
          isRainy: weather?.isRainy ?? false,
          mustIncludeId,
          prompt: activePrompt,
          feedback,
          seed: nextSeed,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setResults(data.outfits || []);
        setEngine(data.engine === "ai" ? "ai" : "smart-local");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (items.length >= 2 && results.length === 0) void generate(21);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  const swapPieceInOutfit = (outfitIndex: number, replaceItemId: string) => {
    const targetItem = items.find((i) => i.id === replaceItemId);
    if (!targetItem) return;
    const pool = items.filter(
      (i) => !i.archived && i.category === targetItem.category && i.id !== replaceItemId
    );
    if (!pool.length) return;
    const replacement = pool[Math.floor(Math.random() * pool.length)];

    setResults((prev) =>
      prev.map((o, idx) =>
        idx === outfitIndex
          ? {
              ...o,
              itemIds: o.itemIds.map((id) => (id === replaceItemId ? replacement.id : id)),
              reasoning: `Swapped in ${replacement.name} (${replacement.primaryColor.toLowerCase()}) for a fresh twist.`,
            }
          : o
      )
    );
  };

  const isSaved = (o: SuggestedOutfit) => {
    const sig = [...o.itemIds].sort().join("|");
    return outfits.some((x) => [...x.itemIds].sort().join("|") === sig);
  };

  const handleFeedback = (o: SuggestedOutfit, sentiment: "up" | "down") => {
    recordFeedback({ itemIds: o.itemIds, sentiment });
    showToast(
      sentiment === "up" ? "Noted — stylist learned your taste!" : "Got it — showing fewer like this",
      sentiment === "up" ? "volt" : "dark"
    );
  };

  return (
    <PageTransition className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)] mb-1 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--cobalt)]" />
            {engine === "ai" ? "Live AI Stylist" : "Smart Harmony Engine"} ·{" "}
            {feedback.length} preferences learned
          </p>
          <h1 className="font-display text-[32px] sm:text-[42px] font-semibold tracking-[-0.04em] leading-none">
            What to wear<span className="text-[var(--cobalt)]">?</span>
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex p-1 rounded-full bg-[var(--bg-surface)] border border-[var(--line)]">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={cn(
                "px-3 py-1.5 rounded-full text-[12px] font-medium flex items-center gap-1.5 cursor-pointer",
                viewMode === "grid"
                  ? "bg-[var(--ink)] text-[var(--bg-canvas)]"
                  : "text-[var(--ink-muted)]"
              )}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode("swipe")}
              className={cn(
                "px-3 py-1.5 rounded-full text-[12px] font-medium flex items-center gap-1.5 cursor-pointer",
                viewMode === "swipe"
                  ? "bg-[var(--volt)] text-[#111110]"
                  : "text-[var(--ink-muted)]"
              )}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Swipe
            </button>
          </div>

          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => generate()}
            disabled={loading || items.length < 2}
            className="h-10 px-4 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium inline-flex items-center gap-2 disabled:opacity-40 cursor-pointer"
          >
            <RefreshCw className={cn("w-4 h-4 text-[var(--volt)]", loading && "animate-spin")} />
            {loading ? "Styling..." : "Refresh"}
          </motion.button>
        </div>
      </div>

      {/* Controls */}
      <div className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {OCCASIONS.map((o) => {
            const active = occasion === o.value;
            return (
              <button
                key={o.value}
                type="button"
                onClick={() => setOccasion(o.value)}
                className={cn(
                  "relative px-4 py-2 rounded-full text-[13px] font-medium whitespace-nowrap cursor-pointer",
                  active ? "text-[var(--bg-canvas)]" : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="stylist-occasion-pill"
                    transition={springSnappy}
                    className="absolute inset-0 rounded-full bg-[var(--ink)]"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  <span>{o.emoji}</span>
                  {o.label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-7 flex flex-wrap gap-1.5">
            {VIBES.map((v) => (
              <button
                key={v.value}
                type="button"
                onClick={() => setVibe(v.value)}
                className={cn(
                  "px-3.5 py-1.5 rounded-full text-[12px] font-medium cursor-pointer border",
                  vibe === v.value
                    ? "bg-[var(--volt)] text-[#111110] border-black/10"
                    : "bg-[var(--bg-studio)] text-[var(--ink-muted)] border-transparent"
                )}
              >
                {v.label}
              </button>
            ))}
          </div>

          <div className="lg:col-span-5 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Temp</span>
              <span className="font-mono text-[12px] font-medium">
                {formatTemp(tempC, profile.tempUnit)}
              </span>
            </div>
            <input
              type="range"
              min={2}
              max={38}
              value={tempC}
              onChange={(e) => setTempC(Number(e.target.value))}
              className="w-full accent-[#111110] cursor-pointer"
            />
          </div>
        </div>

        {mustIncludeItem && (
          <div className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-[var(--bg-studio)] border border-[var(--line-strong)]">
            <img src={mustIncludeItem.imageUrl} alt={mustIncludeItem.name} className="w-7 h-7 rounded-full object-cover" />
            <span className="text-[12px] font-medium">Locked: {mustIncludeItem.name}</span>
            <button
              type="button"
              onClick={() => setMustIncludeId(null)}
              className="w-5 h-5 rounded-full bg-[var(--bg-surface)] flex items-center justify-center cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void generate();
          }}
          className="flex items-center gap-2"
        >
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder='Ask stylist: "rainy day coffee run" or "all black minimal"'
            className="flex-1 h-11 px-4 rounded-full bg-[var(--bg-studio)] border border-[var(--line)] text-[14px] focus:outline-none focus:border-[var(--ink)]"
          />
          <button
            type="submit"
            className="w-11 h-11 rounded-full bg-[var(--volt)] text-[#111110] flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Send prompt"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>

        {/* Quick Multi-Turn Refinement Chips */}
        <div className="flex flex-wrap gap-1.5">
          {QUICK_REFINES.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => {
                setPrompt(chip);
                void generate(undefined, chip);
              }}
              className="px-3 py-1 rounded-full border border-[var(--line)] text-[11px] text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)] cursor-pointer transition-colors"
            >
              {chip}
            </button>
          ))}
        </div>
      </div>

      {/* Results: Empty State, Swipe Deck or Grid */}
      {items.length < 2 ? (
        <div className="rounded-[32px] bg-[var(--bg-surface)] border border-dashed border-[var(--line-strong)] p-12 text-center space-y-4">
          <Sparkles className="w-8 h-8 mx-auto text-[var(--cobalt)]" />
          <div className="space-y-1.5">
            <h2 className="font-display text-[22px] font-semibold">
              Add at least 2 pieces to start styling
            </h2>
            <p className="text-[13px] text-[var(--ink-muted)] max-w-sm mx-auto">
              Once your clothes are in Klozt, Gemini AI builds tailored outfits for your weather, occasion, and vibe.
            </p>
          </div>
          <a
            href="/wardrobe/add"
            className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium"
          >
            Add Clothes Now
          </a>
        </div>
      ) : (
      <AnimatePresence mode="wait">
        {loading ? (
          <motion.div key="loading" className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[460px] rounded-[28px] bg-[var(--bg-stone)] shimmer-bar" />
            ))}
          </motion.div>
        ) : viewMode === "swipe" ? (
          <motion.div key="swipe" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <SwipeDeck
              outfits={results}
              items={items}
              onSave={(o) => {
                handleFeedback(o, "up");
                if (!isSaved(o)) {
                  saveOutfit({
                    name: o.name,
                    itemIds: o.itemIds,
                    occasion: o.occasion,
                    vibe: o.vibe,
                    season: o.season,
                    aiReasoning: o.reasoning,
                    score: o.score,
                    source: "ai",
                  });
                }
              }}
              onSkip={(o) => handleFeedback(o, "down")}
              onWear={(o) => {
                handleFeedback(o, "up");
                logWearOutfit({ outfitName: o.name, itemIds: o.itemIds });
              }}
              onExhausted={() => void generate()}
            />
          </motion.div>
        ) : (
          <motion.div
            key={`grid-${seed}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, ease: editorialEase }}
            className="grid grid-cols-1 md:grid-cols-3 gap-5"
          >
            {results.map((outfit, idx) => {
              const oItems = outfit.itemIds
                .map((id) => items.find((x) => x.id === id))
                .filter((x): x is NonNullable<typeof x> => Boolean(x));
              const sig = [...outfit.itemIds].sort().join("|");
              const saved = isSaved(outfit);
              const worn = wornSig === sig;

              return (
                <div
                  key={`${outfit.name}-${idx}`}
                  className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 flex flex-col gap-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                      Look 0{idx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleFeedback(outfit, "up")}
                        className="w-7 h-7 rounded-full bg-[var(--bg-studio)] flex items-center justify-center hover:bg-[var(--volt)] hover:text-[#111110] cursor-pointer"
                        aria-label="Like outfit"
                      >
                        <ThumbsUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFeedback(outfit, "down")}
                        className="w-7 h-7 rounded-full bg-[var(--bg-studio)] flex items-center justify-center cursor-pointer"
                        aria-label="Dislike outfit"
                      >
                        <ThumbsDown className="w-3 h-3" />
                      </button>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--volt)] text-[#111110] font-mono text-[10px] font-medium ml-1">
                        {outfit.score}%
                      </span>
                    </div>
                  </div>

                  <OutfitCollage items={oItems} interactive />

                  <div className="space-y-1.5 flex-1">
                    <h2 className="font-display text-[21px] font-semibold leading-tight">
                      {outfit.name}
                    </h2>
                    <p className="text-[13px] text-[var(--ink-muted)] leading-relaxed">
                      {outfit.reasoning}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {oItems.map((piece) => (
                      <button
                        key={piece.id}
                        type="button"
                        onClick={() => swapPieceInOutfit(idx, piece.id)}
                        className="px-2.5 py-1 rounded-full bg-[var(--bg-studio)] text-[10px] font-mono uppercase text-[var(--ink-muted)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-2.5 h-2.5" />
                        {piece.subcategory}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        logWearOutfit({ outfitName: outfit.name, itemIds: outfit.itemIds });
                        setWornSig(sig);
                      }}
                      className={cn(
                        "flex-1 h-10 rounded-full text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer",
                        worn
                          ? "bg-[var(--sage)] text-[var(--sage-ink)]"
                          : "bg-[var(--ink)] text-[var(--bg-canvas)]"
                      )}
                    >
                      {worn ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Logged
                        </>
                      ) : (
                        "Wear This"
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShareOutfit(outfit)}
                      className="w-10 h-10 rounded-full bg-[var(--bg-studio)] flex items-center justify-center cursor-pointer"
                      aria-label="Share card"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={saved}
                      onClick={() =>
                        saveOutfit({
                          name: outfit.name,
                          itemIds: outfit.itemIds,
                          occasion: outfit.occasion,
                          vibe: outfit.vibe,
                          season: outfit.season,
                          aiReasoning: outfit.reasoning,
                          score: outfit.score,
                          source: "ai",
                        })
                      }
                      className="w-10 h-10 rounded-full border border-[var(--line-strong)] flex items-center justify-center cursor-pointer"
                      aria-label="Save look"
                    >
                      <Bookmark className={cn("w-4 h-4", saved && "fill-[var(--ink)]")} />
                    </button>
                  </div>
                </div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
      )}

      {shareOutfit && (
        <ShareCardModal
          open={Boolean(shareOutfit)}
          onClose={() => setShareOutfit(null)}
          title={shareOutfit.name}
          subtitle={shareOutfit.occasion}
          items={shareOutfit.itemIds
            .map((id) => items.find((i) => i.id === id))
            .filter((x): x is NonNullable<typeof x> => Boolean(x))}
          score={shareOutfit.score}
          reasoning={shareOutfit.reasoning}
        />
      )}
    </PageTransition>
  );
}

export default function StylistPage() {
  return (
    <Suspense fallback={<div className="h-[420px] rounded-[28px] bg-[var(--bg-stone)] animate-pulse" />}>
      <StylistInner />
    </Suspense>
  );
}

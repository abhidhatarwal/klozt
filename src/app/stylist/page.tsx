"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bookmark,
  Check,
  RefreshCw,
  Send,
  Sparkles,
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
import {
  editorialEase,
  PageTransition,
  springSnappy,
} from "@/components/MotionPrimitives";

function StylistInner() {
  const searchParams = useSearchParams();
  const { items, outfits, profile, weather, saveOutfit, logWearOutfit } =
    useWardrobe();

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
  const [seed, setSeed] = useState(1);

  useEffect(() => {
    if (weather?.tempC !== undefined) {
      setTempC(weather.tempC);
    }
  }, [weather?.tempC]);

  const mustIncludeItem = useMemo(
    () => items.find((i) => i.id === mustIncludeId) ?? null,
    [items, mustIncludeId]
  );

  const generate = async (customSeed?: number) => {
    if (items.length < 2) return;
    setLoading(true);
    setWornSig(null);
    const nextSeed = customSeed ?? seed + Math.floor(Math.random() * 50) + 1;
    setSeed(nextSeed);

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
          prompt,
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
    if (items.length >= 2 && results.length === 0) {
      generate(21);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  const swapPieceInOutfit = (outfitIndex: number, replaceItemId: string) => {
    const targetItem = items.find((i) => i.id === replaceItemId);
    if (!targetItem) return;
    const candidates = items.filter(
      (i) =>
        i.category === targetItem.category &&
        i.id !== replaceItemId &&
        i.status === "clean"
    );
    const fallback = items.filter(
      (i) => i.category === targetItem.category && i.id !== replaceItemId
    );
    const pool = candidates.length ? candidates : fallback;
    if (!pool.length) return;
    const replacement = pool[Math.floor(Math.random() * pool.length)];

    setResults((prev) =>
      prev.map((o, idx) =>
        idx === outfitIndex
          ? {
              ...o,
              itemIds: o.itemIds.map((id) =>
                id === replaceItemId ? replacement.id : id
              ),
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

  return (
    <PageTransition className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)] mb-1 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--cobalt)]" />
            {engine === "ai" ? "Live AI Stylist" : "Smart Harmony Engine"}
          </p>
          <h1 className="font-display text-[32px] sm:text-[42px] font-semibold tracking-[-0.04em] leading-none">
            What to wear<span className="text-[var(--cobalt)]">?</span>
          </h1>
        </div>

        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={() => generate()}
          disabled={loading || items.length < 2}
          className="self-start sm:self-auto h-11 px-5 rounded-full bg-[var(--ink)] text-white text-[13px] font-medium inline-flex items-center gap-2 disabled:opacity-40 cursor-pointer shadow-[0_8px_24px_rgba(17,17,16,0.14)]"
        >
          <RefreshCw
            className={cn("w-4 h-4 text-[var(--volt)]", loading && "animate-spin")}
          />
          {loading ? "Styling..." : "Generate Looks"}
        </motion.button>
      </div>

      {/* Controls Card */}
      <div className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 sm:p-6 space-y-5">
        {/* Occasion Chips */}
        <div className="space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
            Occasion
          </p>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {OCCASIONS.map((o) => {
              const active = occasion === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => setOccasion(o.value)}
                  className={cn(
                    "relative px-4 py-2 rounded-full text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer",
                    active
                      ? "text-white"
                      : "bg-[var(--bg-studio)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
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
        </div>

        {/* Vibe + Temp */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-end">
          <div className="lg:col-span-7 space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              Aesthetic Vibe
            </p>
            <div className="flex flex-wrap gap-1.5">
              {VIBES.map((v) => (
                <button
                  key={v.value}
                  type="button"
                  onClick={() => setVibe(v.value)}
                  className={cn(
                    "px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-all cursor-pointer border",
                    vibe === v.value
                      ? "bg-[var(--volt)] text-[var(--ink)] border-black/10"
                      : "bg-[var(--bg-studio)] text-[var(--ink-muted)] border-transparent hover:text-[var(--ink)]"
                  )}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                Weather Temp
              </span>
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

        {/* Must Include Selector */}
        {mustIncludeItem && (
          <div className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-[var(--bg-studio)] border border-[var(--line-strong)]">
            <img
              src={mustIncludeItem.imageUrl}
              alt={mustIncludeItem.name}
              className="w-7 h-7 rounded-full object-cover"
            />
            <span className="text-[12px] font-medium">
              Locked: {mustIncludeItem.name}
            </span>
            <button
              type="button"
              onClick={() => setMustIncludeId(null)}
              className="w-5 h-5 rounded-full bg-white flex items-center justify-center cursor-pointer"
              aria-label="Unlock item"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Prompt Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            generate();
          }}
          className="flex items-center gap-2"
        >
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder='Try: "Comfy coffee run, slightly windy" or "sharp dinner look"'
            className="flex-1 h-12 px-5 rounded-full bg-[var(--bg-studio)] border border-[var(--line)] text-[14px] placeholder:text-[var(--ink-subtle)] focus:outline-none focus:border-[var(--ink)] transition-colors"
          />
          <motion.button
            type="submit"
            whileTap={{ scale: 0.94 }}
            className="w-12 h-12 rounded-full bg-[var(--volt)] text-[var(--ink)] flex items-center justify-center shrink-0 cursor-pointer hover:brightness-95"
            aria-label="Send prompt"
          >
            <Send className="w-4 h-4" strokeWidth={2.2} />
          </motion.button>
        </form>
      </div>

      {/* Results Grid */}
      <AnimatePresence mode="wait">
        {loading ? (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="grid grid-cols-1 md:grid-cols-3 gap-5"
          >
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-[460px] rounded-[28px] bg-[var(--bg-stone)] shimmer-bar"
              />
            ))}
          </motion.div>
        ) : (
          <motion.div
            key={`results-${seed}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: editorialEase }}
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
                <motion.div
                  key={`${outfit.name}-${idx}`}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.42,
                    delay: idx * 0.08,
                    ease: editorialEase,
                  }}
                  className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 flex flex-col gap-4 shadow-[0_10px_28px_rgba(17,17,16,0.03)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                      Look 0{idx + 1}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--volt)] text-[var(--ink)] font-mono text-[10px] font-medium">
                      {outfit.score}% fit
                    </span>
                  </div>

                  <OutfitCollage items={oItems} interactive />

                  <div className="space-y-2 flex-1">
                    <h2 className="font-display text-[21px] font-semibold tracking-[-0.03em] leading-tight">
                      {outfit.name}
                    </h2>
                    <p className="text-[13px] leading-relaxed text-[var(--ink-muted)]">
                      {outfit.reasoning}
                    </p>
                    <p className="text-[11px] text-[var(--ink)] bg-[var(--bg-studio)] rounded-xl px-3 py-2">
                      {outfit.stylingTip}
                    </p>
                  </div>

                  {/* Quick Swap Piece Pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {oItems.map((piece) => (
                      <button
                        key={piece.id}
                        type="button"
                        onClick={() => swapPieceInOutfit(idx, piece.id)}
                        title={`Tap to swap ${piece.name}`}
                        className="px-2.5 py-1 rounded-full bg-[var(--bg-studio)] hover:bg-[var(--bg-stone)] text-[10px] font-mono uppercase tracking-[0.04em] text-[var(--ink-muted)] inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <RefreshCw className="w-2.5 h-2.5" />
                        {piece.subcategory}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        logWearOutfit({
                          outfitName: outfit.name,
                          itemIds: outfit.itemIds,
                        });
                        setWornSig(sig);
                      }}
                      className={cn(
                        "flex-1 h-10 rounded-full text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors",
                        worn
                          ? "bg-[var(--sage)] text-[var(--sage-ink)]"
                          : "bg-[var(--ink)] text-white"
                      )}
                    >
                      {worn ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Logged
                        </>
                      ) : (
                        "Wear This"
                      )}
                    </motion.button>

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
                      className={cn(
                        "w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer transition-colors",
                        saved
                          ? "bg-[var(--bg-studio)] border-[var(--line)]"
                          : "bg-white border-[var(--line-strong)] hover:bg-[var(--bg-studio)]"
                      )}
                      aria-label="Save look"
                    >
                      <Bookmark
                        className={cn("w-4 h-4", saved && "fill-[var(--ink)]")}
                      />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </PageTransition>
  );
}

export default function StylistPage() {
  return (
    <Suspense
      fallback={
        <div className="h-[420px] rounded-[28px] bg-[var(--bg-stone)] animate-pulse" />
      }
    >
      <StylistInner />
    </Suspense>
  );
}

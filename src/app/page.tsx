"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Bookmark,
  Check,
  CloudRain,
  CloudSun,
  Plus,
  RefreshCw,
  Shirt,
  Sparkles,
  Sun,
  WashingMachine,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import { generateSmartOutfits } from "@/lib/stylist-engine";
import {
  cn,
  costPerWear,
  formatMoney,
  formatTemp,
  getSeasonFromTemp,
} from "@/lib/utils";
import { OutfitCollage } from "@/components/OutfitCollage";
import { ItemCard } from "@/components/ItemCard";
import {
  editorialEase,
  PageTransition,
  Reveal,
  springSnappy,
} from "@/components/MotionPrimitives";

export default function HomePage() {
  const {
    hydrated,
    items,
    outfits,
    profile,
    weather,
    toggleItemFavorite,
    setItemStatus,
    saveOutfit,
    logWearOutfit,
  } = useWardrobe();

  const [shuffleSeed, setShuffleSeed] = useState(11);
  const [wornToday, setWornToday] = useState(false);

  const tempC = weather?.tempC ?? 17;
  const isRainy = weather?.isRainy ?? false;

  const suggestions = useMemo(() => {
    if (items.length < 2) return [];
    return generateSmartOutfits({
      items,
      occasion: "casual",
      vibe: profile.preferredVibes[0] ?? "minimal",
      tempC,
      isRainy,
      count: 3,
      seed: shuffleSeed,
    });
  }, [items, profile.preferredVibes, tempC, isRainy, shuffleSeed]);

  const activeFit = suggestions[0] ?? null;
  const activeFitItems = useMemo(() => {
    if (!activeFit) return [];
    return activeFit.itemIds
      .map((id) => items.find((i) => i.id === id))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [activeFit, items]);

  const cleanItems = useMemo(
    () => items.filter((i) => i.status === "clean"),
    [items]
  );
  const laundryItems = useMemo(
    () => items.filter((i) => i.status !== "clean"),
    [items]
  );

  const stats = useMemo(() => {
    const totalValue = items.reduce((s, i) => s + (i.price || 0), 0);
    const totalWears = items.reduce((s, i) => s + i.wearCount, 0);
    const pricedItems = items.filter((i) => i.price > 0);
    const avgCpw =
      pricedItems.length > 0
        ? pricedItems.reduce((s, i) => s + costPerWear(i.price, i.wearCount), 0) /
          pricedItems.length
        : 0;
    const cleanPct = items.length
      ? Math.round((cleanItems.length / items.length) * 100)
      : 100;
    return { totalValue, totalWears, avgCpw, cleanPct };
  }, [items, cleanItems.length]);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  }, []);

  const alreadySaved = useMemo(() => {
    if (!activeFit) return false;
    const sig = [...activeFit.itemIds].sort().join("|");
    return outfits.some((o) => [...o.itemIds].sort().join("|") === sig);
  }, [activeFit, outfits]);

  const WeatherIcon = isRainy ? CloudRain : tempC >= 24 ? Sun : CloudSun;

  const handleShuffle = () => {
    setWornToday(false);
    setShuffleSeed((s) => s + 17);
  };

  const handleWearFit = () => {
    if (!activeFit) return;
    logWearOutfit({
      outfitName: activeFit.name,
      itemIds: activeFit.itemIds,
      note: `${formatTemp(tempC, profile.tempUnit)} · ${weather?.condition ?? "Clear"}`,
    });
    setWornToday(true);
  };

  const handleSaveFit = () => {
    if (!activeFit || alreadySaved) return;
    saveOutfit({
      name: activeFit.name,
      itemIds: activeFit.itemIds,
      occasion: activeFit.occasion,
      vibe: activeFit.vibe,
      season: activeFit.season,
      aiReasoning: activeFit.reasoning,
      score: activeFit.score,
      source: "ai",
    });
  };

  const dateLabel = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  if (!hydrated) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-14 w-64 rounded-2xl bg-[var(--bg-stone)]" />
        <div className="h-[420px] w-full rounded-[32px] bg-[var(--bg-stone)]" />
      </div>
    );
  }

  return (
    <PageTransition className="space-y-8 sm:space-y-10">
      {/* Editorial Greeting + Weather Pill */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)] mb-1.5">
            {dateLabel} · {getSeasonFromTemp(tempC)} rotation
          </p>
          <h1 className="font-display text-[32px] sm:text-[42px] font-semibold tracking-[-0.04em] leading-[1.02]">
            {greeting}, {profile.name}
            <span className="text-[var(--ink-subtle)]">.</span>
          </h1>
        </div>

        <Link
          href="/settings"
          className="self-start sm:self-auto inline-flex items-center gap-2.5 pl-2.5 pr-4 py-2 rounded-full bg-[var(--bg-surface)] border border-[var(--line)] hover:border-[var(--line-strong)] transition-all shadow-[0_4px_16px_rgba(17,17,16,0.03)]"
        >
          <span className="w-8 h-8 rounded-full bg-[var(--bg-studio)] flex items-center justify-center">
            <WeatherIcon className="w-4 h-4 text-[var(--ink)]" strokeWidth={1.8} />
          </span>
          <div className="flex flex-col leading-tight">
            <span className="font-display text-[15px] font-semibold tracking-[-0.02em]">
              {formatTemp(tempC, profile.tempUnit)}{" "}
              <span className="font-sans text-[12px] font-normal text-[var(--ink-muted)]">
                {weather?.condition ?? "Clear"}
              </span>
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--ink-subtle)]">
              {weather?.city ?? profile.city}
            </span>
          </div>
        </Link>
      </section>

      {/* Hero Outfit of the Day Card */}
      <section>
        {activeFit && activeFitItems.length > 0 ? (
          <div className="rounded-[32px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 sm:p-6 shadow-[0_18px_50px_rgba(17,17,16,0.045)]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              {/* Animated Collage Stage */}
              <div className="lg:col-span-7">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${activeFit.name}-${shuffleSeed}`}
                    initial={{ opacity: 0, scale: 0.96, rotate: -0.6 }}
                    animate={{ opacity: 1, scale: 1, rotate: 0 }}
                    exit={{ opacity: 0, scale: 0.97, y: 8 }}
                    transition={{ duration: 0.42, ease: editorialEase }}
                  >
                    <OutfitCollage
                      items={activeFitItems}
                      interactive
                      className="min-h-[300px] sm:min-h-[380px]"
                    />
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Stylist Brief & Actions */}
              <div className="lg:col-span-5 flex flex-col justify-between gap-6 px-1 sm:px-2">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--volt)] text-[var(--ink)] font-mono text-[10px] font-medium uppercase tracking-[0.08em]">
                      <Sparkles className="w-3 h-3" strokeWidth={2.2} />
                      Fit of the Day
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-[var(--bg-studio)] font-mono text-[10px] text-[var(--ink-muted)] uppercase tracking-[0.06em]">
                      {activeFit.score}% match
                    </span>
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`${activeFit.name}-${shuffleSeed}-text`}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.32, ease: editorialEase }}
                      className="space-y-2.5"
                    >
                      <h2 className="font-display text-[28px] sm:text-[34px] font-semibold tracking-[-0.035em] leading-[1.06]">
                        {activeFit.name}
                      </h2>
                      <p className="text-[14px] leading-relaxed text-[var(--ink-muted)]">
                        {activeFit.reasoning}
                      </p>
                      <p className="text-[12px] text-[var(--ink)] bg-[var(--bg-studio)] border border-[var(--line)] rounded-2xl px-3.5 py-2.5">
                        <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)] mr-2">
                          Tip
                        </span>
                        {activeFit.stylingTip}
                      </p>
                    </motion.div>
                  </AnimatePresence>

                  {/* Color Story Dots */}
                  <div className="flex items-center gap-2 pt-1">
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-subtle)]">
                      Palette
                    </span>
                    <div className="flex items-center -space-x-1.5">
                      {activeFitItems.map((it) => (
                        <span
                          key={it.id}
                          title={`${it.primaryColor} · ${it.name}`}
                          className="w-5 h-5 rounded-full border-2 border-white shadow-sm"
                          style={{ backgroundColor: it.colorHex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Action Row */}
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center gap-2">
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      onClick={handleWearFit}
                      className={cn(
                        "flex-1 h-12 rounded-full text-[14px] font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer",
                        wornToday
                          ? "bg-[var(--sage)] text-[var(--sage-ink)]"
                          : "bg-[var(--ink)] text-white hover:bg-[#232320]"
                      )}
                    >
                      {wornToday ? (
                        <>
                          <Check className="w-4 h-4" strokeWidth={2.5} />
                          Logged for Today
                        </>
                      ) : (
                        <>
                          Wear This Today
                          <ArrowRight className="w-4 h-4 text-[var(--volt)]" />
                        </>
                      )}
                    </motion.button>

                    <motion.button
                      whileTap={{ scale: 0.92 }}
                      onClick={handleSaveFit}
                      disabled={alreadySaved}
                      className={cn(
                        "w-12 h-12 rounded-full border flex items-center justify-center transition-colors cursor-pointer",
                        alreadySaved
                          ? "bg-[var(--bg-studio)] border-[var(--line)] text-[var(--ink)]"
                          : "bg-white border-[var(--line-strong)] hover:bg-[var(--bg-studio)]"
                      )}
                      aria-label="Save look"
                    >
                      <Bookmark
                        className={cn("w-4 h-4", alreadySaved && "fill-[var(--ink)]")}
                        strokeWidth={2}
                      />
                    </motion.button>

                    <motion.button
                      whileTap={{ rotate: 180, scale: 0.92 }}
                      transition={springSnappy}
                      onClick={handleShuffle}
                      className="w-12 h-12 rounded-full bg-[var(--bg-studio)] border border-[var(--line)] flex items-center justify-center hover:border-[var(--line-strong)] transition-colors cursor-pointer"
                      aria-label="Shuffle outfit"
                    >
                      <RefreshCw className="w-4 h-4" strokeWidth={2} />
                    </motion.button>
                  </div>

                  <Link
                    href="/stylist"
                    className="inline-flex items-center justify-center gap-1.5 py-2 text-[12px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors"
                  >
                    Open full AI Stylist for occasions & prompts
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-[32px] bg-[var(--bg-surface)] border border-dashed border-[var(--line-strong)] p-10 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-[var(--bg-studio)] flex items-center justify-center">
              <Shirt className="w-6 h-6 text-[var(--ink-muted)]" />
            </div>
            <div>
              <h2 className="font-display text-[22px] font-semibold">
                Your rack is empty
              </h2>
              <p className="text-[14px] text-[var(--ink-muted)] mt-1">
                Upload at least 2 pieces to unlock daily AI outfit drops.
              </p>
            </div>
            <Link
              href="/wardrobe/add"
              className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[var(--ink)] text-white text-[13px] font-medium"
            >
              <Plus className="w-4 h-4 text-[var(--volt)]" />
              Scan First Piece
            </Link>
          </div>
        )}
      </section>

      {/* Minimalist KPI Strip */}
      <Reveal delay={0.08}>
        <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            {
              label: "Total Pieces",
              value: String(items.length),
              sub: `${cleanItems.length} clean`,
            },
            {
              label: "Closet Ready",
              value: `${stats.cleanPct}%`,
              sub: `${laundryItems.length} in care`,
            },
            {
              label: "Avg Cost / Wear",
              value: formatMoney(stats.avgCpw, profile.currency),
              sub: `${stats.totalWears} total wears`,
            },
            {
              label: "Archive Value",
              value: formatMoney(stats.totalValue, profile.currency),
              sub: `${outfits.length} saved looks`,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-[22px] bg-[var(--bg-surface)] border border-[var(--line)] px-4 py-4 flex flex-col gap-1"
            >
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                {stat.label}
              </span>
              <span className="font-display text-[26px] font-semibold tracking-[-0.03em] leading-none mt-1">
                {stat.value}
              </span>
              <span className="text-[11px] text-[var(--ink-subtle)]">
                {stat.sub}
              </span>
            </div>
          ))}
        </section>
      </Reveal>

      {/* Recent Pieces Horizontal Shelf */}
      {items.length > 0 && (
        <Reveal delay={0.14}>
          <section className="space-y-4">
            <div className="flex items-end justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                  Latest Drops
                </p>
                <h2 className="font-display text-[22px] font-semibold tracking-[-0.03em]">
                  In Your Rotation
                </h2>
              </div>
              <Link
                href="/wardrobe"
                className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors"
              >
                View all
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              {items.slice(0, 4).map((item, i) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  index={i}
                  currency={profile.currency}
                  onToggleFavorite={toggleItemFavorite}
                />
              ))}
            </div>
          </section>
        </Reveal>
      )}

      {/* Quick Laundry Care Strip */}
      {laundryItems.length > 0 && (
        <Reveal delay={0.18}>
          <section className="rounded-[24px] bg-[var(--amber)]/55 border border-[#825216]/12 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-full bg-white/80 flex items-center justify-center shrink-0">
                <WashingMachine className="w-5 h-5 text-[var(--amber-ink)]" strokeWidth={1.8} />
              </div>
              <div>
                <p className="text-[14px] font-medium text-[var(--amber-ink)]">
                  {laundryItems.length}{" "}
                  {laundryItems.length === 1 ? "piece" : "pieces"} out for care
                </p>
                <p className="text-[12px] text-[var(--amber-ink)]/80">
                  {laundryItems.map((i) => i.name).join(" · ")}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                laundryItems.forEach((i) => setItemStatus(i.id, "clean"))
              }
              className="self-start sm:self-auto px-4 py-2 rounded-full bg-[var(--ink)] text-white text-[12px] font-medium hover:bg-[#232320] transition-colors cursor-pointer shrink-0"
            >
              Mark All Clean
            </button>
          </section>
        </Reveal>
      )}
    </PageTransition>
  );
}

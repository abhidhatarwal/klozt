"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Bookmark,
  Calendar,
  Check,
  CloudRain,
  CloudSun,
  Layers,
  Plus,
  RefreshCw,
  Share2,
  Shirt,
  ShoppingBag,
  Sparkles,
  Sun,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import { generateSmartOutfits } from "@/lib/stylist-engine";
import { cn, formatTemp } from "@/lib/utils";
import { OutfitCollage } from "@/components/OutfitCollage";
import { ShareCardModal } from "@/components/ShareCardModal";
import {
  editorialEase,
  PageTransition,
  springSnappy,
} from "@/components/MotionPrimitives";

export default function HomePage() {
  const {
    hydrated,
    items,
    outfits,
    plannedLooks,
    profile,
    weather,
    feedback,
    saveOutfit,
    logWearOutfit,
  } = useWardrobe();

  const [shuffleSeed, setShuffleSeed] = useState(11);
  const [wornToday, setWornToday] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const activeItems = useMemo(() => items.filter((i) => !i.archived), [items]);
  const tempC = weather?.tempC ?? 24;
  const isRainy = weather?.isRainy ?? false;

  const firstName = useMemo(() => {
    const clean = (profile.name || "").trim();
    if (!clean) return "";
    return clean.split(/\s+/)[0];
  }, [profile.name]);

  const suggestions = useMemo(() => {
    if (activeItems.length < 2) return [];
    return generateSmartOutfits({
      items: activeItems,
      occasion: "casual",
      vibe: profile.preferredVibes[0] ?? "minimal",
      tempC,
      isRainy,
      count: 3,
      seed: shuffleSeed,
      feedback,
    });
  }, [activeItems, feedback, profile.preferredVibes, tempC, isRainy, shuffleSeed]);

  const activeFit = suggestions[0] ?? null;
  const activeFitItems = useMemo(() => {
    if (!activeFit) return [];
    return activeFit.itemIds
      .map((id) => items.find((i) => i.id === id))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [activeFit, items]);

  const totalWears = useMemo(
    () => activeItems.reduce((s, i) => s + i.wearCount, 0),
    [activeItems]
  );

  const alreadySaved = useMemo(() => {
    if (!activeFit) return false;
    const sig = [...activeFit.itemIds].sort().join("|");
    return outfits.some((o) => [...o.itemIds].sort().join("|") === sig);
  }, [activeFit, outfits]);

  const WeatherIcon = isRainy ? CloudRain : tempC >= 24 ? Sun : CloudSun;

  const dateLabel = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  if (!hydrated) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-12 w-56 rounded-2xl bg-[var(--bg-stone)]" />
        <div className="h-[calc(100dvh-180px)] max-h-[540px] w-full rounded-[32px] bg-[var(--bg-stone)]" />
      </div>
    );
  }

  return (
    <PageTransition className="flex flex-col gap-4 md:h-[calc(100dvh-108px)] md:max-h-[760px]">
      {/* Compact Top Row: Date + Day + Temp + "Hi, FirstName." + Add Button */}
      <section className="flex items-end justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--ink-muted)] mb-1">
            <span>{dateLabel}</span>
            <span className="opacity-40">·</span>
            <span className="inline-flex items-center gap-1 text-[var(--ink)] font-medium">
              <WeatherIcon className="w-3.5 h-3.5" strokeWidth={2} />
              {formatTemp(tempC, profile.tempUnit)}
            </span>
          </div>
          <h1 className="font-display text-[30px] sm:text-[38px] font-semibold tracking-[-0.04em] leading-none truncate">
            Hi{firstName ? `, ${firstName}` : ""}
            <span className="text-[var(--cobalt)]">.</span>
          </h1>
        </div>

        <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.96 }} className="shrink-0">
          <Link
            href="/wardrobe/add"
            className="inline-flex items-center gap-1.5 h-11 px-4 sm:px-5 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] sm:text-[14px] font-medium shadow-[0_8px_22px_rgba(17,17,16,0.16)]"
          >
            <Plus className="w-4 h-4 text-[var(--volt)]" strokeWidth={2.5} />
            <span>Add Piece</span>
          </Link>
        </motion.div>
      </section>

      {/* Main Single-Screen Bento Stage */}
      {activeFit && activeFitItems.length > 0 ? (
        <section className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Hero Fit of the Day */}
          <div className="lg:col-span-7 min-h-0 rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-3.5 sm:p-4 flex flex-col gap-3 shadow-[0_14px_40px_rgba(17,17,16,0.04)]">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--volt)] text-[#111110] font-mono text-[10px] font-semibold uppercase tracking-[0.06em]">
                <Sparkles className="w-3 h-3" strokeWidth={2.2} />
                Today&apos;s Fit
              </span>
              <div className="flex items-center gap-1.5">
                {activeFitItems.slice(0, 5).map((it) => (
                  <span
                    key={it.id}
                    className="w-4 h-4 rounded-full border border-black/15"
                    style={{ backgroundColor: it.colorHex }}
                    title={it.primaryColor}
                  />
                ))}
                <span className="ml-1 font-mono text-[10px] text-[var(--ink-muted)]">
                  {activeFit.score}%
                </span>
              </div>
            </div>

            <div className="flex-1 min-h-[220px] overflow-hidden">
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${activeFit.name}-${shuffleSeed}`}
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.34, ease: editorialEase }}
                  className="h-full"
                >
                  <OutfitCollage
                    items={activeFitItems}
                    interactive
                    className="h-full max-h-[380px]"
                  />
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0 pt-0.5">
              <div className="min-w-0">
                <h2 className="font-display text-[20px] sm:text-[22px] font-semibold tracking-[-0.03em] truncate">
                  {activeFit.name}
                </h2>
                <p className="text-[12px] text-[var(--ink-muted)] truncate">
                  {activeFit.reasoning}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    logWearOutfit({
                      outfitName: activeFit.name,
                      itemIds: activeFit.itemIds,
                    });
                    setWornToday(true);
                  }}
                  className={cn(
                    "h-10 px-4 rounded-full text-[13px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors",
                    wornToday
                      ? "bg-[var(--sage)] text-[var(--sage-ink)]"
                      : "bg-[var(--ink)] text-[var(--bg-canvas)]"
                  )}
                >
                  {wornToday ? (
                    <>
                      <Check className="w-4 h-4" strokeWidth={2.5} /> Logged
                    </>
                  ) : (
                    <>
                      Wear <ArrowRight className="w-3.5 h-3.5 text-[var(--volt)]" />
                    </>
                  )}
                </motion.button>

                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  className="w-10 h-10 rounded-full bg-[var(--bg-studio)] flex items-center justify-center cursor-pointer"
                  aria-label="Share fit card"
                >
                  <Share2 className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  disabled={alreadySaved}
                  onClick={() =>
                    saveOutfit({
                      name: activeFit.name,
                      itemIds: activeFit.itemIds,
                      occasion: activeFit.occasion,
                      vibe: activeFit.vibe,
                      season: activeFit.season,
                      aiReasoning: activeFit.reasoning,
                      score: activeFit.score,
                      source: "ai",
                    })
                  }
                  className="w-10 h-10 rounded-full border border-[var(--line-strong)] flex items-center justify-center cursor-pointer disabled:opacity-50"
                  aria-label="Save look"
                >
                  <Bookmark className={cn("w-4 h-4", alreadySaved && "fill-[var(--ink)]")} />
                </button>

                <motion.button
                  whileTap={{ rotate: 180, scale: 0.92 }}
                  transition={springSnappy}
                  onClick={() => {
                    setWornToday(false);
                    setShuffleSeed((s) => s + 17);
                  }}
                  className="w-10 h-10 rounded-full bg-[var(--bg-studio)] flex items-center justify-center cursor-pointer"
                  aria-label="Shuffle"
                >
                  <RefreshCw className="w-4 h-4" />
                </motion.button>
              </div>
            </div>
          </div>

          {/* Right: Compact Stats + Quick Tiles + Mini Rack */}
          <div className="lg:col-span-5 min-h-0 flex flex-col gap-3.5">
            {/* 3 Minimal Stats (NO money, NO laundry) */}
            <div className="grid grid-cols-3 gap-2.5 shrink-0">
              {[
                { label: "Pieces", value: activeItems.length },
                { label: "Looks", value: outfits.length },
                { label: "Wears", value: totalWears },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-[22px] bg-[var(--bg-surface)] border border-[var(--line)] p-3.5 text-center"
                >
                  <p className="font-display text-[26px] font-semibold tracking-[-0.03em] leading-none">
                    {s.value}
                  </p>
                  <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)] mt-1">
                    {s.label}
                  </p>
                </div>
              ))}
            </div>

            {/* Quick 2x2 Action Tiles */}
            <div className="grid grid-cols-2 gap-2.5 shrink-0">
              {[
                { href: "/stylist", label: "AI Stylist", sub: "Swipe & style", icon: Sparkles },
                { href: "/outfits", label: "Moodboard", sub: "Mix & match", icon: Layers },
                {
                  href: "/plan",
                  label: "Plan & Trips",
                  sub: plannedLooks[0]?.event || "Calendar & pack",
                  icon: Calendar,
                },
                { href: "/check", label: "Style Check", sub: "Before you buy", icon: ShoppingBag },
              ].map(({ href, label, sub, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="rounded-[22px] bg-[var(--bg-surface)] border border-[var(--line)] hover:border-[var(--line-strong)] p-3.5 flex flex-col gap-2.5 transition-all group"
                >
                  <span className="w-9 h-9 rounded-2xl bg-[var(--bg-studio)] group-hover:bg-[var(--volt)] group-hover:text-[#111110] flex items-center justify-center transition-colors">
                    <Icon className="w-4 h-4" strokeWidth={2} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold truncate">{label}</p>
                    <p className="text-[11px] text-[var(--ink-muted)] truncate">{sub}</p>
                  </div>
                </Link>
              ))}
            </div>

            {/* Compact Latest Pieces Strip */}
            <div className="flex-1 min-h-0 rounded-[24px] bg-[var(--bg-surface)] border border-[var(--line)] p-3.5 flex flex-col gap-2.5">
              <div className="flex items-center justify-between shrink-0">
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                  Latest Pieces
                </span>
                <Link
                  href="/wardrobe"
                  className="text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] inline-flex items-center gap-0.5"
                >
                  All <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              <div className="flex-1 min-h-[78px] grid grid-cols-4 gap-2">
                {activeItems.slice(0, 4).map((it) => (
                  <Link
                    key={it.id}
                    href={`/wardrobe/${it.id}`}
                    className="rounded-[14px] bg-[var(--bg-studio)] overflow-hidden group border border-black/[0.04] p-1.5 flex items-center justify-center"
                  >
                    <img
                      src={it.imageUrl}
                      alt={it.name}
                      className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                    />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : (
        /* Single-Screen Clean Welcome State (0–1 pieces) */
        <section className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 rounded-[32px] bg-[var(--bg-surface)] border border-[var(--line)] p-7 sm:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-3 max-w-md">
              <div className="w-14 h-14 rounded-full bg-[var(--volt)] flex items-center justify-center">
                <Shirt className="w-6 h-6 text-[#111110]" strokeWidth={2} />
              </div>
              <h2 className="font-display text-[30px] sm:text-[38px] font-bold tracking-[-0.04em] leading-[1.04]">
                Your wardrobe starts here.
              </h2>
              <p className="text-[14px] text-[var(--ink-muted)] leading-relaxed">
                Add photos of your clothes — Klozt tags them automatically and creates daily outfits tailored to your weather.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/wardrobe/add"
                className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[14px] font-medium"
              >
                <Plus className="w-4 h-4 text-[var(--volt)]" strokeWidth={2.5} />
                Add First Piece
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 h-12 px-5 rounded-full bg-[var(--bg-studio)] text-[var(--ink)] text-[13px] font-medium"
              >
                Sign In
              </Link>
            </div>
          </div>

          <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-2.5">
            {[
              { href: "/stylist", label: "AI Stylist", sub: "Swipe & style looks", icon: Sparkles },
              { href: "/outfits", label: "Moodboard", sub: "Drag & compose", icon: Layers },
              { href: "/plan", label: "Plan & Trips", sub: "Calendar & pack", icon: Calendar },
              { href: "/check", label: "Style Check", sub: "Before you buy", icon: ShoppingBag },
            ].map(({ href, label, sub, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="rounded-[24px] bg-[var(--bg-surface)] border border-[var(--line)] hover:border-[var(--line-strong)] px-4 py-3.5 flex items-center gap-3.5 transition-all group"
              >
                <span className="w-10 h-10 rounded-2xl bg-[var(--bg-studio)] group-hover:bg-[var(--volt)] group-hover:text-[#111110] flex items-center justify-center shrink-0 transition-colors">
                  <Icon className="w-4 h-4" strokeWidth={2} />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold truncate">{label}</p>
                  <p className="text-[11px] text-[var(--ink-muted)] truncate">{sub}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {activeFit && (
        <ShareCardModal
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          title={activeFit.name}
          subtitle="TODAY'S FIT"
          items={activeFitItems}
          score={activeFit.score}
          reasoning={activeFit.reasoning}
        />
      )}
    </PageTransition>
  );
}

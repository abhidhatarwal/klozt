"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, Calendar, Sparkles } from "lucide-react";
import { useWardrobe } from "@/lib/store";
import { analyzeWardrobeGaps } from "@/lib/stylist-engine";
import { CATEGORIES } from "@/lib/types";
import {
  cn,
  costPerWear,
  daysSince,
  formatMoney,
  formatShortDate,
} from "@/lib/utils";
import { WrappedModal } from "@/components/WrappedModal";
import { editorialEase, PageTransition, Reveal } from "@/components/MotionPrimitives";

export default function InsightsPage() {
  const { items, wearLogs, profile } = useWardrobe();
  const [wrappedOpen, setWrappedOpen] = useState(false);

  const activeItems = useMemo(() => items.filter((i) => !i.archived), [items]);

  const sortedByValue = useMemo(() => {
    return [...activeItems]
      .filter((i) => i.price > 0)
      .sort(
        (a, b) =>
          costPerWear(a.price, a.wearCount) - costPerWear(b.price, b.wearCount)
      );
  }, [activeItems]);

  const finance = useMemo(() => {
    const gross = items.reduce((s, i) => s + (i.price || 0), 0);
    const resale = items.reduce((s, i) => s + (i.resalePrice || 0), 0);
    const net = Math.max(0, gross - resale);
    const lentOut = activeItems.filter((i) => Boolean(i.lentTo)).length;
    return { gross, resale, net, lentOut };
  }, [activeItems, items]);

  const forgotten = useMemo(() => {
    return activeItems.filter((i) => {
      const d = daysSince(i.lastWornAt);
      return d === null || d >= 30;
    });
  }, [activeItems]);

  const categoryCounts = useMemo(() => {
    return CATEGORIES.map((c) => ({
      ...c,
      count: activeItems.filter((i) => i.category === c.value).length,
      spend: activeItems
        .filter((i) => i.category === c.value)
        .reduce((s, i) => s + (i.price || 0), 0),
    })).filter((c) => c.count > 0);
  }, [activeItems]);

  const maxCatCount = Math.max(1, ...categoryCounts.map((c) => c.count));
  const gaps = useMemo(() => analyzeWardrobeGaps(activeItems), [activeItems]);

  const last14 = useMemo(() => {
    const loggedDates = new Set(wearLogs.map((l) => l.date));
    return Array.from({ length: 14 }, (_, idx) => {
      const d = new Date();
      d.setDate(d.getDate() - (13 - idx));
      const key = d.toISOString().slice(0, 10);
      return {
        key,
        day: d.toLocaleDateString("en-US", { weekday: "narrow" }),
        num: d.getDate(),
        logged: loggedDates.has(key),
      };
    });
  }, [wearLogs]);

  return (
    <PageTransition className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)] mb-1">
            Analytics & Wear History
          </p>
          <h1 className="font-display text-[32px] sm:text-[42px] font-semibold tracking-[-0.04em] leading-none">
            Closet Insights<span className="text-[var(--cobalt)]">.</span>
          </h1>
        </div>

        <motion.button
          whileTap={{ scale: 0.96 }}
          onClick={() => setWrappedOpen(true)}
          className="self-start sm:self-auto h-11 px-5 rounded-full bg-[var(--volt)] text-[#111110] text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer shadow"
        >
          <Sparkles className="w-4 h-4" />
          Open Klozt Wrapped
        </motion.button>
      </div>

      {/* Finance Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Gross Value", value: formatMoney(finance.gross, profile.currency) },
          { label: "Resale Recovered", value: formatMoney(finance.resale, profile.currency) },
          { label: "Net Spend", value: formatMoney(finance.net, profile.currency) },
          { label: "Currently Lent", value: `${finance.lentOut} pieces` },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-[22px] bg-[var(--bg-surface)] border border-[var(--line)] p-4"
          >
            <p className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
              {stat.label}
            </p>
            <p className="font-display text-[24px] font-semibold mt-1">{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Color DNA */}
      <Reveal>
        <section className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[18px] font-semibold">Color DNA</h2>
            <span className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
              {activeItems.length} swatches
            </span>
          </div>
          <div className="flex h-12 rounded-2xl overflow-hidden border border-black/10 bg-[var(--bg-studio)]">
            {activeItems.length === 0 ? (
              <div className="w-full h-full flex items-center justify-center font-mono text-[11px] text-[var(--ink-subtle)]">
                Add clothes to reveal your Color DNA
              </div>
            ) : (
              activeItems.map((item) => (
                <Link
                  key={item.id}
                  href={`/wardrobe/${item.id}`}
                  title={`${item.name} (${item.primaryColor})`}
                  className="flex-1 transition-transform hover:scale-y-110"
                  style={{ backgroundColor: item.colorHex }}
                />
              ))
            )}
          </div>
        </section>
      </Reveal>

      {/* AI Gap Tips */}
      <Reveal delay={0.06}>
        <section className="space-y-3">
          <h2 className="font-display text-[20px] font-semibold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--cobalt)]" />
            Smart Capsule Tips
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {gaps.map((gap, i) => (
              <motion.div
                key={gap.title}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06, ease: editorialEase }}
                className="rounded-[24px] bg-[#111110] text-white p-5 space-y-2"
              >
                <span className="inline-flex px-2.5 py-0.5 rounded-full bg-[var(--volt)] text-[#111110] font-mono text-[10px] font-medium uppercase">
                  {gap.impact}
                </span>
                <h3 className="font-display text-[18px] font-semibold leading-snug">
                  {gap.title}
                </h3>
                <p className="text-[12px] text-white/70 leading-relaxed">{gap.reason}</p>
              </motion.div>
            ))}
          </div>
        </section>
      </Reveal>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Reveal delay={0.1} className="lg:col-span-7">
          <section className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 space-y-4">
            <h2 className="font-display text-[19px] font-semibold">Cost-Per-Wear Ranking</h2>
            <div className="divide-y divide-[var(--line)]">
              {sortedByValue.slice(0, 6).map((item, idx) => (
                <Link
                  key={item.id}
                  href={`/wardrobe/${item.id}`}
                  className="py-3 flex items-center gap-3 hover:opacity-80"
                >
                  <span className="font-mono text-[11px] text-[var(--ink-subtle)] w-5">
                    0{idx + 1}
                  </span>
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-11 h-11 rounded-xl object-cover bg-[var(--bg-studio)] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-medium truncate">{item.name}</p>
                    <p className="font-mono text-[10px] text-[var(--ink-muted)]">
                      {item.wearCount} wears · {formatMoney(item.price, profile.currency)}
                    </p>
                  </div>
                  <span className="font-display text-[16px] font-semibold">
                    {formatMoney(costPerWear(item.price, item.wearCount), profile.currency)}
                    <span className="font-mono text-[10px] font-normal text-[var(--ink-muted)]">
                      /w
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </Reveal>

        <Reveal delay={0.14} className="lg:col-span-5 space-y-6">
          <section className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 space-y-4">
            <h2 className="font-display text-[19px] font-semibold">Category & Spend</h2>
            <div className="space-y-3">
              {categoryCounts.map((c) => (
                <div key={c.value} className="space-y-1">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium">{c.label}</span>
                    <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                      {c.count} · {formatMoney(c.spend, profile.currency)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--bg-studio)] overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${(c.count / maxCatCount) * 100}%` }}
                      transition={{ duration: 0.7, ease: editorialEase }}
                      className="h-full rounded-full bg-[var(--ink)]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {forgotten.length > 0 && (
            <section className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 space-y-3">
              <h2 className="font-display text-[19px] font-semibold">Needs Rotation</h2>
              <div className="space-y-2">
                {forgotten.map((item) => (
                  <Link
                    key={item.id}
                    href={`/stylist?include=${item.id}`}
                    className="flex items-center gap-3 p-2 rounded-2xl bg-[var(--bg-studio)]"
                  >
                    <img src={item.imageUrl} alt={item.name} className="w-10 h-10 rounded-xl object-cover" />
                    <div className="flex-1 min-w-0">
                      <p className="text-[12px] font-medium truncate">{item.name}</p>
                      <p className="font-mono text-[10px] text-[var(--ink-muted)]">
                        Last: {formatShortDate(item.lastWornAt)}
                      </p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-[var(--ink-muted)]" />
                  </Link>
                ))}
              </div>
            </section>
          )}
        </Reveal>
      </div>

      {/* 14-Day Calendar */}
      <Reveal delay={0.18}>
        <section className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[19px] font-semibold flex items-center gap-2">
              <Calendar className="w-4 h-4" /> Last 14 Days
            </h2>
            <span className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
              {wearLogs.length} logs
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-[repeat(14,minmax(0,1fr))]">
            {last14.map((d) => (
              <div
                key={d.key}
                className={cn(
                  "rounded-2xl py-2.5 flex flex-col items-center gap-1 border text-[11px]",
                  d.logged
                    ? "bg-[var(--volt)] border-black/10 text-[#111110] font-semibold"
                    : "bg-[var(--bg-studio)] border-transparent text-[var(--ink-muted)]"
                )}
              >
                <span className="font-mono text-[9px] uppercase opacity-70">{d.day}</span>
                <span>{d.num}</span>
              </div>
            ))}
          </div>

          <div className="divide-y divide-[var(--line)]">
            {wearLogs.slice(0, 6).map((log) => (
              <div key={log.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-[13px] font-medium">{log.outfitName}</p>
                  <p className="font-mono text-[10px] text-[var(--ink-muted)]">
                    {log.date} · {log.itemIds.length} pieces
                    {log.weatherTemp !== undefined ? ` · ${log.weatherTemp}°C` : ""}
                  </p>
                </div>
                <div className="flex -space-x-2">
                  {log.selfieUrl && (
                    <img
                      src={log.selfieUrl}
                      alt="OOTD selfie"
                      className="w-8 h-8 rounded-full object-cover border-2 border-[var(--volt)]"
                    />
                  )}
                  {log.itemIds.slice(0, 4).map((id) => {
                    const it = items.find((x) => x.id === id);
                    if (!it) return null;
                    return (
                      <img
                        key={id}
                        src={it.imageUrl}
                        alt={it.name}
                        className="w-8 h-8 rounded-full object-cover border-2 border-[var(--bg-surface)]"
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      </Reveal>

      <WrappedModal
        open={wrappedOpen}
        onClose={() => setWrappedOpen(false)}
        items={items}
        wearLogs={wearLogs}
        profile={profile}
      />
    </PageTransition>
  );
}

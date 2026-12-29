"use client";

import React, { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  Camera,
  Check,
  Luggage,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import { generatePackingList } from "@/lib/stylist-engine";
import { processUploadedImage } from "@/lib/color-extract";
import { cn, formatTemp, todayKey } from "@/lib/utils";
import { PageTransition, springSnappy } from "@/components/MotionPrimitives";

export default function PlanPage() {
  const {
    items,
    outfits,
    plannedLooks,
    packingLists,
    wearLogs,
    profile,
    addPlannedLook,
    deletePlannedLook,
    addPackingList,
    togglePackingItem,
    deletePackingList,
    logWearOutfit,
    showToast,
  } = useWardrobe();

  const selfieInputRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<"calendar" | "trips">("calendar");

  // Planner form
  const [planDate, setPlanDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [eventLabel, setEventLabel] = useState("");
  const [selectedOutfitId, setSelectedOutfitId] = useState(outfits[0]?.id ?? "");

  // Trip form
  const [tripName, setTripName] = useState("");
  const [destination, setDestination] = useState("");
  const [tripDays, setTripDays] = useState("4");
  const [tripTemp, setTripTemp] = useState("22");
  const [generatingTrip, setGeneratingTrip] = useState(false);

  const upcomingDays = useMemo(() => {
    return Array.from({ length: 10 }, (_, idx) => {
      const d = new Date();
      d.setDate(d.getDate() + idx);
      const key = d.toISOString().slice(0, 10);
      return {
        key,
        label: idx === 0 ? "Today" : idx === 1 ? "Tomorrow" : d.toLocaleDateString("en-US", { weekday: "short" }),
        num: d.getDate(),
        month: d.toLocaleDateString("en-US", { month: "short" }),
        plans: plannedLooks.filter((p) => p.date === key),
      };
    });
  }, [plannedLooks]);

  const handlePlanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = outfits.find((o) => o.id === selectedOutfitId);
    if (!chosen) return;
    addPlannedLook({
      date: planDate,
      event: eventLabel.trim() || "Planned Fit",
      outfitName: chosen.name,
      outfitId: chosen.id,
      itemIds: chosen.itemIds,
    });
    setEventLabel("");
  };

  const handleSelfieUpload = async (file: File) => {
    try {
      const info = await processUploadedImage(file);
      const fallbackOutfit = outfits[0];
      logWearOutfit({
        outfitId: fallbackOutfit?.id ?? null,
        outfitName: fallbackOutfit?.name ?? "OOTD Mirror Check",
        itemIds: fallbackOutfit?.itemIds ?? items.slice(0, 3).map((i) => i.id),
        date: todayKey(),
        selfieUrl: info.dataUrl,
        note: "OOTD Mirror Selfie",
      });
    } catch {
      showToast("Could not read selfie image");
    }
  };

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destination.trim()) return;
    setGeneratingTrip(true);
    let tempC = Number(tripTemp) || 20;
    let isRainy = false;

    try {
      const res = await fetch(`/api/weather?city=${encodeURIComponent(destination.trim())}`);
      if (res.ok) {
        const w = await res.json();
        tempC = w.tempC;
        isRainy = Boolean(w.isRainy);
      }
    } catch {
      // keep manual fallback temp
    }

    const days = Math.max(2, Math.min(14, Number(tripDays) || 4));
    const start = new Date();
    const end = new Date();
    end.setDate(start.getDate() + days - 1);

    const ids = generatePackingList(items, days, tempC, isRainy);
    addPackingList({
      name: tripName.trim() || `${destination.trim()} Capsule`,
      destination: destination.trim(),
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
      tempC,
      isRainy,
      vibe: profile.preferredVibes[0] ?? "minimal",
      items: ids.map((itemId) => ({ itemId, packed: false })),
    });
    setTripName("");
    setDestination("");
    setGeneratingTrip(false);
  };

  const selfieLogs = useMemo(
    () => wearLogs.filter((l) => Boolean(l.selfieUrl)),
    [wearLogs]
  );

  return (
    <PageTransition className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)] mb-1">
            Schedule & Travel
          </p>
          <h1 className="font-display text-[32px] sm:text-[42px] font-semibold tracking-[-0.04em] leading-none">
            Plan Ahead<span className="text-[var(--cobalt)]">.</span>
          </h1>
        </div>

        <div className="self-start sm:self-auto inline-flex p-1 rounded-full bg-[var(--bg-surface)] border border-[var(--line)]">
          {[
            { id: "calendar" as const, label: "Outfit Calendar", icon: Calendar },
            { id: "trips" as const, label: "Packing Lists", icon: Luggage },
          ].map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={cn(
                  "relative px-4 py-1.5 rounded-full text-[13px] font-medium flex items-center gap-1.5 cursor-pointer",
                  active ? "text-[var(--bg-canvas)]" : "text-[var(--ink-muted)]"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="plan-tab-pill"
                    transition={springSnappy}
                    className="absolute inset-0 rounded-full bg-[var(--ink)]"
                  />
                )}
                <Icon className="w-3.5 h-3.5 relative z-10" />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {tab === "calendar" ? (
          <motion.div
            key="cal"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-6"
          >
            {/* Next 10 Days Strip */}
            <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {upcomingDays.map((day) => (
                <button
                  key={day.key}
                  type="button"
                  onClick={() => setPlanDate(day.key)}
                  className={cn(
                    "min-w-[82px] rounded-[22px] p-3 border text-center shrink-0 transition-all cursor-pointer",
                    planDate === day.key
                      ? "bg-[var(--ink)] text-[var(--bg-canvas)] border-[var(--ink)]"
                      : "bg-[var(--bg-surface)] border-[var(--line)]"
                  )}
                >
                  <p className="font-mono text-[9px] uppercase opacity-70">{day.label}</p>
                  <p className="font-display text-[22px] font-semibold leading-tight mt-0.5">
                    {day.num}
                  </p>
                  <p className="font-mono text-[9px] opacity-60">{day.month}</p>
                  {day.plans.length > 0 && (
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--volt)] mt-1" />
                  )}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Add Planned Look */}
              <form
                onSubmit={handlePlanSubmit}
                className="lg:col-span-5 rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 space-y-4 h-fit"
              >
                <h2 className="font-display text-[19px] font-semibold">Schedule a Fit</h2>
                <div className="space-y-1.5">
                  <label className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Date</label>
                  <input
                    type="date"
                    value={planDate}
                    onChange={(e) => setPlanDate(e.target.value)}
                    className="w-full h-11 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Event</label>
                  <input
                    value={eventLabel}
                    onChange={(e) => setEventLabel(e.target.value)}
                    placeholder="Presentation, Date Night, Wedding..."
                    className="w-full h-11 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Saved Look</label>
                  <select
                    value={selectedOutfitId}
                    onChange={(e) => setSelectedOutfitId(e.target.value)}
                    className="w-full h-11 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px]"
                  >
                    {outfits.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name} ({o.occasion})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={!outfits.length}
                  className="w-full h-11 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
                >
                  <Plus className="w-4 h-4 text-[var(--volt)]" />
                  Add to Calendar
                </button>

                {/* OOTD Mirror Selfie Button */}
                <div className="pt-2 border-t border-[var(--line)] space-y-2">
                  <input
                    ref={selfieInputRef}
                    type="file"
                    accept="image/*"
                    capture="user"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleSelfieUpload(f);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => selfieInputRef.current?.click()}
                    className="w-full h-10 rounded-full bg-[var(--volt)] text-[#111110] text-[12px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    Log Today&apos;s Mirror Selfie
                  </button>
                </div>
              </form>

              {/* Upcoming List + Selfies */}
              <div className="lg:col-span-7 space-y-5">
                <div className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 space-y-3">
                  <h2 className="font-display text-[19px] font-semibold">
                    Upcoming Outfits ({plannedLooks.length})
                  </h2>
                  {plannedLooks.length === 0 ? (
                    <p className="text-[13px] text-[var(--ink-muted)] py-6 text-center">
                      No upcoming looks scheduled yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--line)]">
                      {plannedLooks.map((plan) => (
                        <div key={plan.id} className="py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                              {plan.date} · {plan.event}
                            </p>
                            <p className="font-display text-[17px] font-semibold truncate">
                              {plan.outfitName}
                            </p>
                            <div className="flex -space-x-2 mt-1.5">
                              {plan.itemIds.slice(0, 5).map((id) => {
                                const it = items.find((x) => x.id === id);
                                if (!it) return null;
                                return (
                                  <img
                                    key={id}
                                    src={it.imageUrl}
                                    alt={it.name}
                                    className="w-8 h-8 rounded-full object-cover border-2 border-[var(--bg-surface)] bg-[var(--bg-studio)]"
                                  />
                                );
                              })}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                logWearOutfit({
                                  outfitId: plan.outfitId ?? null,
                                  outfitName: plan.outfitName,
                                  itemIds: plan.itemIds,
                                  note: plan.event,
                                })
                              }
                              className="px-3 py-1.5 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[11px] font-medium cursor-pointer"
                            >
                              Wore It
                            </button>
                            <button
                              type="button"
                              onClick={() => deletePlannedLook(plan.id)}
                              className="w-8 h-8 rounded-full bg-[var(--bg-studio)] flex items-center justify-center text-[var(--ink-muted)] cursor-pointer"
                              aria-label="Remove plan"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {selfieLogs.length > 0 && (
                  <div className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 space-y-3">
                    <h2 className="font-display text-[19px] font-semibold">OOTD Mirror Diary</h2>
                    <div className="grid grid-cols-3 gap-2.5">
                      {selfieLogs.map((l) => (
                        <div key={l.id} className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-[var(--bg-studio)]">
                          <img src={l.selfieUrl} alt={l.outfitName} className="w-full h-full object-cover" />
                          <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-full bg-black/65 text-white font-mono text-[9px]">
                            {l.date}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="trips"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            <form
              onSubmit={handleCreateTrip}
              className="lg:col-span-4 rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 space-y-4"
            >
              <div className="flex items-center gap-2 font-display text-[19px] font-semibold">
                <Sparkles className="w-4 h-4 text-[var(--cobalt)]" />
                Generate Capsule Bag
              </div>
              <input
                value={tripName}
                onChange={(e) => setTripName(e.target.value)}
                placeholder="Trip name (e.g. Goa Weekend)"
                className="w-full h-11 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px]"
              />
              <input
                required
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Destination city (live weather!)"
                className="w-full h-11 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px]"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Days</label>
                  <input
                    type="number"
                    min="2"
                    max="14"
                    value={tripDays}
                    onChange={(e) => setTripDays(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[var(--bg-studio)] text-[13px] mt-1"
                  />
                </div>
                <div>
                  <label className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Typical °C</label>
                  <input
                    type="number"
                    value={tripTemp}
                    onChange={(e) => setTripTemp(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[var(--bg-studio)] text-[13px] mt-1"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={generatingTrip || items.length < 2}
                className="w-full h-11 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium cursor-pointer disabled:opacity-40"
              >
                {generatingTrip ? "Fetching Forecast..." : "Build Packing List"}
              </button>
            </form>

            <div className="lg:col-span-8 space-y-4">
              {packingLists.length === 0 ? (
                <div className="rounded-[28px] bg-[var(--bg-surface)] border border-dashed border-[var(--line-strong)] p-12 text-center space-y-2">
                  <Luggage className="w-8 h-8 mx-auto text-[var(--ink-subtle)]" />
                  <p className="font-display text-[20px] font-semibold">No trips packed yet</p>
                  <p className="text-[13px] text-[var(--ink-muted)]">
                    Enter a city and Klozt pulls live weather to curate a minimal mix-and-match bag.
                  </p>
                </div>
              ) : (
                packingLists.map((list) => {
                  const packedCount = list.items.filter((i) => i.packed).length;
                  const pct = list.items.length
                    ? Math.round((packedCount / list.items.length) * 100)
                    : 0;
                  return (
                    <div
                      key={list.id}
                      className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                            {list.destination} · {formatTemp(list.tempC, profile.tempUnit)}
                            {list.isRainy ? " · Rain expected" : ""}
                          </p>
                          <h3 className="font-display text-[22px] font-semibold">{list.name}</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => deletePackingList(list.id)}
                          className="w-8 h-8 rounded-full bg-[var(--bg-studio)] flex items-center justify-center text-[var(--ink-muted)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between font-mono text-[10px] text-[var(--ink-muted)]">
                          <span>Packed {packedCount} / {list.items.length}</span>
                          <span>{pct}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-[var(--bg-studio)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--volt)] transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {list.items.map((pi) => {
                          const garment = items.find((i) => i.id === pi.itemId);
                          if (!garment) return null;
                          return (
                            <button
                              key={pi.itemId}
                              type="button"
                              onClick={() => togglePackingItem(list.id, pi.itemId)}
                              className={cn(
                                "flex items-center gap-3 p-2.5 rounded-2xl border text-left transition-all cursor-pointer",
                                pi.packed
                                  ? "bg-[var(--sage)]/60 border-[#245133]/20 opacity-80"
                                  : "bg-[var(--bg-studio)] border-transparent"
                              )}
                            >
                              <span
                                className={cn(
                                  "w-6 h-6 rounded-full border flex items-center justify-center shrink-0",
                                  pi.packed
                                    ? "bg-[#111110] border-[#111110] text-[var(--volt)]"
                                    : "border-[var(--line-strong)] bg-[var(--bg-surface)]"
                                )}
                              >
                                {pi.packed && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                              </span>
                              <img
                                src={garment.imageUrl}
                                alt={garment.name}
                                className="w-10 h-10 rounded-xl object-contain bg-[#F4F2EE] p-0.5 shrink-0"
                              />
                              <div className="min-w-0">
                                <p className={cn("text-[12px] font-medium truncate", pi.packed && "line-through")}>
                                  {garment.name}
                                </p>
                                <p className="font-mono text-[9px] uppercase text-[var(--ink-muted)]">
                                  {garment.subcategory}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageTransition>
  );
}

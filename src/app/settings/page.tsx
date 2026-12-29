"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Cloud,
  Download,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import {
  COLOR_SEASONS,
  DEFAULT_COLLECTIONS,
  SILHOUETTES,
  VIBES,
  type UserProfile,
  type Vibe,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { PageTransition } from "@/components/MotionPrimitives";
import { CloudSyncCard } from "@/components/CloudSyncCard";

interface AIStatus {
  liveAI: boolean;
  provider: string;
  cloudSync: boolean;
}

export default function SettingsPage() {
  const {
    profile,
    items,
    outfits,
    wearLogs,
    plannedLooks,
    packingLists,
    wishlist,
    weather,
    updateProfile,
    refreshWeather,
    clearAllData,
    showToast,
  } = useWardrobe();

  const [name, setName] = useState(profile.name);
  const [city, setCity] = useState(profile.city);
  const [newCollection, setNewCollection] = useState("");
  const [status, setStatus] = useState<AIStatus | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const collections = profile.customCollections ?? DEFAULT_COLLECTIONS;

  useEffect(() => {
    setName(profile.name);
    setCity(profile.city);
  }, [profile.name, profile.city]);

  useEffect(() => {
    fetch("/api/ai/status")
      .then((r) => r.json())
      .then((d) => setStatus(d))
      .catch(() => {});
  }, []);

  const toggleVibe = (v: Vibe) => {
    const exists = profile.preferredVibes.includes(v);
    updateProfile({
      preferredVibes: exists
        ? profile.preferredVibes.filter((x) => x !== v)
        : [...profile.preferredVibes, v],
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextCity = city.trim() || "Mumbai";
    updateProfile({ name: name.trim(), city: nextCity, onboardingDone: true });
    await refreshWeather(nextCity);
    showToast("Preferences saved", "volt");
  };

  const handleAddCollection = () => {
    const clean = newCollection.trim();
    if (!clean || collections.includes(clean)) return;
    updateProfile({ customCollections: [...collections, clean] });
    setNewCollection("");
    showToast(`Added "${clean}" collection`, "volt");
  };

  const handleExport = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          { profile, items, outfits, wearLogs, plannedLooks, packingLists, wishlist },
          null,
          2
        ),
      ],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `klozt-wardrobe-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported wardrobe JSON");
  };

  return (
    <PageTransition className="space-y-6 max-w-3xl mx-auto">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)] mb-1">
          Preferences & Fit Profile
        </p>
        <h1 className="font-display text-[32px] sm:text-[40px] font-semibold tracking-[-0.04em] leading-none">
          Settings<span className="text-[var(--cobalt)]">.</span>
        </h1>
      </div>

      {/* System Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-[24px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-[var(--volt)] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-[#111110]" />
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">AI Engine</p>
            <p className="text-[14px] font-semibold">{status?.provider ?? "Smart Local Engine"}</p>
            <p className="text-[11px] text-[var(--ink-subtle)]">
              {status?.liveAI ? "Live API + rate limit active" : "Add GEMINI_API_KEY in Vercel"}
            </p>
          </div>
        </div>

        <div className="rounded-[24px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-[var(--bg-studio)] flex items-center justify-center shrink-0">
            <Cloud className="w-5 h-5 text-[var(--ink)]" />
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Storage Engine</p>
            <p className="text-[14px] font-semibold">
              {status?.cloudSync ? "Supabase Ready" : "IndexedDB (Large Capacity)"}
            </p>
            <p className="text-[11px] text-[var(--ink-subtle)]">
              Upgraded beyond 5MB localStorage limit
            </p>
          </div>
        </div>
      </div>

      {/* Supabase Auth & Cloud Sync */}
      <CloudSyncCard />

      {/* Profile Form */}
      <form
        onSubmit={handleSave}
        className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[20px] font-semibold">Profile & Theme</h2>
          <div className="inline-flex p-1 rounded-full bg-[var(--bg-studio)]">
            {(["light", "dark"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => updateProfile({ theme: t })}
                className={cn(
                  "px-3 py-1 rounded-full text-[12px] font-medium flex items-center gap-1 cursor-pointer",
                  (profile.theme ?? "light") === t
                    ? "bg-[var(--ink)] text-[var(--bg-canvas)]"
                    : "text-[var(--ink-muted)]"
                )}
              >
                {t === "light" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Your Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-11 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[14px]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
              City (Live Weather)
            </label>
            <div className="flex gap-2">
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="flex-1 h-11 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[14px]"
              />
              <button
                type="button"
                onClick={() => refreshWeather(city)}
                className="w-11 h-11 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] flex items-center justify-center cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
            {weather && (
              <p className="font-mono text-[10px] text-[var(--ink-subtle)]">
                {weather.city} · {weather.tempC}°C · {weather.condition}
              </p>
            )}
          </div>
        </div>

        {/* Fit & Seasonal Color Profile */}
        <div className="space-y-3 pt-2 border-t border-[var(--line)]">
          <p className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
            Personal Color Season
          </p>
          <div className="flex flex-wrap gap-1.5">
            {COLOR_SEASONS.map((cs) => (
              <button
                key={cs}
                type="button"
                onClick={() => updateProfile({ colorSeason: cs })}
                className={cn(
                  "px-3 py-1.5 rounded-full text-[12px] font-medium cursor-pointer",
                  (profile.colorSeason ?? "Neutral / All") === cs
                    ? "bg-[var(--ink)] text-[var(--bg-canvas)]"
                    : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                )}
              >
                {cs}
              </button>
            ))}
          </div>

          <p className="font-mono text-[10px] uppercase text-[var(--ink-muted)] pt-2">
            Preferred Silhouette
          </p>
          <div className="flex flex-wrap gap-1.5">
            {SILHOUETTES.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => updateProfile({ silhouette: s.value })}
                className={cn(
                  "px-3 py-1.5 rounded-full text-[12px] font-medium cursor-pointer",
                  (profile.silhouette ?? "relaxed") === s.value
                    ? "bg-[var(--volt)] text-[#111110]"
                    : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Currency</label>
            <div className="flex gap-1.5">
              {(["USD", "INR", "EUR", "GBP"] as UserProfile["currency"][]).map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => updateProfile({ currency: cur })}
                  className={cn(
                    "px-3.5 py-1.5 rounded-full text-[12px] font-medium cursor-pointer",
                    profile.currency === cur
                      ? "bg-[var(--ink)] text-[var(--bg-canvas)]"
                      : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                  )}
                >
                  {cur}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
              Auto-Laundry Rules
            </label>
            <button
              type="button"
              onClick={() =>
                updateProfile({ autoLaundryPrompt: !(profile.autoLaundryPrompt ?? true) })
              }
              className={cn(
                "px-4 py-1.5 rounded-full text-[12px] font-medium cursor-pointer",
                (profile.autoLaundryPrompt ?? true)
                  ? "bg-[var(--sage)] text-[var(--sage-ink)]"
                  : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
              )}
            >
              {(profile.autoLaundryPrompt ?? true) ? "Enabled (auto-queue)" : "Manual only"}
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <label className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
            Default Aesthetic Vibes
          </label>
          <div className="flex flex-wrap gap-1.5">
            {VIBES.map((v) => {
              const active = profile.preferredVibes.includes(v.value);
              return (
                <button
                  key={v.value}
                  type="button"
                  onClick={() => toggleVibe(v.value)}
                  className={cn(
                    "px-3.5 py-1.5 rounded-full text-[12px] font-medium cursor-pointer",
                    active ? "bg-[var(--volt)] text-[#111110]" : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                  )}
                >
                  {v.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          className="h-11 px-6 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer"
        >
          <Check className="w-4 h-4 text-[var(--volt)]" />
          Save Changes
        </button>
      </form>

      {/* Custom Collections */}
      <div className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 space-y-4">
        <h2 className="font-display text-[20px] font-semibold">Custom Collections</h2>
        <div className="flex flex-wrap gap-1.5">
          {collections.map((col) => (
            <span
              key={col}
              className="px-3 py-1 rounded-full bg-[var(--bg-studio)] text-[12px] font-medium"
            >
              {col}
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            value={newCollection}
            onChange={(e) => setNewCollection(e.target.value)}
            placeholder="Add capsule (e.g. Monsoon, Gym, Wedding)"
            className="flex-1 h-10 px-4 rounded-full bg-[var(--bg-studio)] text-[13px]"
          />
          <button
            type="button"
            onClick={handleAddCollection}
            className="h-10 px-4 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--volt)]" />
            Add
          </button>
        </div>
      </div>

      {/* Data Controls */}
      <div className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 space-y-4">
        <h2 className="font-display text-[20px] font-semibold">Archive Data</h2>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="h-10 px-4 rounded-full bg-[var(--bg-studio)] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export Full JSON
          </button>
          <button
            type="button"
            onClick={() => updateProfile({ onboardingDone: false })}
            className="h-10 px-4 rounded-full bg-[var(--bg-studio)] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Re-run Setup
          </button>
          {confirmClear ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  clearAllData();
                  setConfirmClear(false);
                }}
                className="h-10 px-4 rounded-full bg-[#b42318] text-white text-[13px] font-medium cursor-pointer"
              >
                Confirm Wipe
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="h-10 px-4 rounded-full bg-[var(--bg-studio)] text-[13px] font-medium cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="h-10 px-4 rounded-full border border-[var(--line)] text-[13px] font-medium text-[#b42318] inline-flex items-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Clear Closet
            </button>
          )}
        </div>
      </div>
    </PageTransition>
  );
}

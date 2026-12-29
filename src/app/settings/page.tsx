"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Cloud,
  Download,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import { VIBES, type UserProfile, type Vibe } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PageTransition } from "@/components/MotionPrimitives";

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
    weather,
    updateProfile,
    refreshWeather,
    resetToStarter,
    clearAllData,
    showToast,
  } = useWardrobe();

  const [name, setName] = useState(profile.name);
  const [city, setCity] = useState(profile.city);
  const [status, setStatus] = useState<AIStatus | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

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
    const nextCity = city.trim() || "Tokyo";
    updateProfile({ name: name.trim() || "Alex", city: nextCity });
    await refreshWeather(nextCity);
    showToast("Preferences saved", "volt");
  };

  const handleExport = () => {
    const blob = new Blob(
      [JSON.stringify({ profile, items, outfits, wearLogs }, null, 2)],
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
          Preferences & Integrations
        </p>
        <h1 className="font-display text-[32px] sm:text-[40px] font-semibold tracking-[-0.04em] leading-none">
          Settings<span className="text-[var(--cobalt)]">.</span>
        </h1>
      </div>

      {/* System Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-[24px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-[var(--volt)] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-[var(--ink)]" />
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Stylist & Tagging Engine
            </p>
            <p className="text-[14px] font-semibold">
              {status?.provider ?? "Smart Local Engine"}
            </p>
            <p className="text-[11px] text-[var(--ink-subtle)]">
              {status?.liveAI
                ? "Connected via API key"
                : "Add GEMINI_API_KEY for live Vision AI"}
            </p>
          </div>
        </div>

        <div className="rounded-[24px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-[var(--bg-studio)] flex items-center justify-center shrink-0">
            <Cloud className="w-5 h-5 text-[var(--ink)]" />
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Storage Mode
            </p>
            <p className="text-[14px] font-semibold">
              {status?.cloudSync ? "Supabase Ready" : "Local-First Browser"}
            </p>
            <p className="text-[11px] text-[var(--ink-subtle)]">
              Schema included at supabase/schema.sql
            </p>
          </div>
        </div>
      </div>

      {/* Profile Form */}
      <form
        onSubmit={handleSave}
        className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 sm:p-6 space-y-5"
      >
        <h2 className="font-display text-[20px] font-semibold">
          Profile & Weather
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              Your Name
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-11 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[14px] focus:outline-none focus:border-[var(--ink)]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              City (Live Weather)
            </label>
            <div className="flex gap-2">
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Mumbai, London, Tokyo..."
                className="flex-1 h-11 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[14px] focus:outline-none focus:border-[var(--ink)]"
              />
              <button
                type="button"
                onClick={() => refreshWeather(city)}
                className="w-11 h-11 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] flex items-center justify-center cursor-pointer"
                aria-label="Refresh weather"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
            {weather && (
              <p className="font-mono text-[10px] text-[var(--ink-subtle)]">
                Current: {weather.city} · {weather.tempC}°C · {weather.condition} ({weather.source})
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              Currency
            </label>
            <div className="flex gap-1.5">
              {(["USD", "INR", "EUR", "GBP"] as UserProfile["currency"][]).map(
                (cur) => (
                  <button
                    key={cur}
                    type="button"
                    onClick={() => updateProfile({ currency: cur })}
                    className={cn(
                      "px-3.5 py-1.5 rounded-full text-[12px] font-medium cursor-pointer",
                      profile.currency === cur
                        ? "bg-[var(--ink)] text-white"
                        : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                    )}
                  >
                    {cur}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="space-y-2">
            <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              Temperature Unit
            </label>
            <div className="flex gap-1.5">
              {(["C", "F"] as UserProfile["tempUnit"][]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => updateProfile({ tempUnit: u })}
                  className={cn(
                    "px-4 py-1.5 rounded-full text-[12px] font-medium cursor-pointer",
                    profile.tempUnit === u
                      ? "bg-[var(--ink)] text-white"
                      : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                  )}
                >
                  °{u}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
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
                    active
                      ? "bg-[var(--volt)] text-[var(--ink)]"
                      : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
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
          className="h-11 px-6 rounded-full bg-[var(--ink)] text-white text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer hover:bg-[#232320]"
        >
          <Check className="w-4 h-4 text-[var(--volt)]" />
          Save Changes
        </button>
      </form>

      {/* Data Controls */}
      <div className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 sm:p-6 space-y-4">
        <h2 className="font-display text-[20px] font-semibold">
          Archive Data
        </h2>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="h-10 px-4 rounded-full bg-[var(--bg-studio)] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer hover:bg-[var(--bg-stone)]"
          >
            <Download className="w-4 h-4" />
            Export JSON
          </button>

          <button
            type="button"
            onClick={resetToStarter}
            className="h-10 px-4 rounded-full bg-[var(--bg-studio)] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer hover:bg-[var(--bg-stone)]"
          >
            <RotateCcw className="w-4 h-4" />
            Restore Starter Capsule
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
              className="h-10 px-4 rounded-full border border-[var(--line)] text-[13px] font-medium text-[#b42318] inline-flex items-center gap-2 cursor-pointer hover:bg-[#fef3f2]"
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

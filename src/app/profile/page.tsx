"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Check,
  Download,
  LogIn,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Sun,
  Trash2,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import { getSupabaseClient } from "@/lib/supabase/client";
import { sanitizeUsername } from "@/lib/friends";
import {
  COLOR_SEASONS,
  DEFAULT_COLLECTIONS,
  SILHOUETTES,
  VIBES,
  type UserProfile,
  type Vibe,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { PageTransition, springSnappy } from "@/components/MotionPrimitives";

function HorizontalChipBar<T extends string>({
  label,
  options,
  value,
  onSelect,
  accent = "ink",
  layoutKey,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onSelect: (v: T) => void;
  accent?: "ink" | "volt";
  layoutKey: string;
}) {
  return (
    <div className="space-y-2.5">
      <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--ink-muted)] px-1">
        {label}
      </p>
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1.5 snap-x snap-mandatory scroll-smooth">
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onSelect(opt.value)}
              className={cn(
                "relative px-4 py-2.5 rounded-full text-[13px] font-medium whitespace-nowrap snap-start shrink-0 cursor-pointer transition-colors border",
                active
                  ? accent === "volt"
                    ? "text-[#111110] border-black/10"
                    : "text-[var(--bg-canvas)] border-transparent"
                  : "bg-[var(--bg-studio)] text-[var(--ink-muted)] border-transparent hover:text-[var(--ink)]"
              )}
            >
              {active && (
                <motion.span
                  layoutId={layoutKey}
                  transition={springSnappy}
                  className={cn(
                    "absolute inset-0 rounded-full",
                    accent === "volt" ? "bg-[var(--volt)]" : "bg-[var(--ink)]"
                  )}
                />
              )}
              <span className="relative z-10">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const {
    profile,
    user,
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
  const [username, setUsername] = useState(profile.username ?? "");
  const [city, setCity] = useState(profile.city);
  const [newCollection, setNewCollection] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);

  const collections = profile.customCollections ?? DEFAULT_COLLECTIONS;
  const initial = (profile.name || user?.email || "K").trim().charAt(0).toUpperCase();

  useEffect(() => {
    setName(profile.name);
    setUsername(profile.username ?? "");
    setCity(profile.city);
  }, [profile.name, profile.username, profile.city]);

  const toggleVibe = (v: Vibe) => {
    const exists = profile.preferredVibes.includes(v);
    updateProfile({
      preferredVibes: exists
        ? profile.preferredVibes.length > 1
          ? profile.preferredVibes.filter((x) => x !== v)
          : profile.preferredVibes
        : [...profile.preferredVibes, v],
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextCity = city.trim() || "Mumbai";
    const cleanHandle = sanitizeUsername(username);
    updateProfile({
      name: name.trim(),
      username: cleanHandle || undefined,
      city: nextCity,
      onboardingDone: true,
    });
    const sb = getSupabaseClient();
    if (sb && user && cleanHandle) {
      const { error } = await sb
        .from("profiles")
        .upsert({ id: user.id, name: name.trim(), username: cleanHandle, city: nextCity });
      if (error?.code === "23505") {
        showToast("That @username is already taken");
        return;
      }
    }
    await refreshWeather(nextCity);
    showToast("Profile updated", "volt");
  };

  const handleAddCollection = () => {
    const clean = newCollection.trim();
    if (!clean || collections.includes(clean)) return;
    updateProfile({ customCollections: [...collections, clean] });
    setNewCollection("");
    showToast(`Added "${clean}"`, "volt");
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
    a.download = `klozt-archive-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported wardrobe");
  };

  const handleSignOut = async () => {
    const sb = getSupabaseClient();
    if (!sb) return;
    await sb.auth.signOut();
    showToast("Signed out");
  };

  return (
    <PageTransition className="space-y-4 max-w-2xl mx-auto">
      {/* Page Title */}
      <div className="flex items-end justify-between gap-4">
        <h1 className="font-display text-[34px] sm:text-[42px] font-semibold tracking-[-0.04em] leading-none">
          Profile<span className="text-[var(--cobalt)]">.</span>
        </h1>

        {user ? (
          <button
            type="button"
            onClick={handleSignOut}
            className="h-9 px-3.5 rounded-full bg-[var(--bg-surface)] border border-[var(--line)] text-[12px] font-medium inline-flex items-center gap-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        ) : (
          <Link
            href="/login"
            className="h-9 px-4 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[12px] font-medium inline-flex items-center gap-1.5"
          >
            <LogIn className="w-3.5 h-3.5 text-[var(--volt)]" />
            Sign In
          </Link>
        )}
      </div>

      {/* Hero Identity Card */}
      <form
        onSubmit={handleSave}
        className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-full bg-[var(--volt)] text-[#111110] flex items-center justify-center font-display text-[24px] font-bold shrink-0">
            {initial}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display text-[20px] font-semibold truncate">
              {profile.name ? profile.name.trim().split(/\s+/)[0] : "Your Closet"}
            </p>
            <p className="font-mono text-[11px] text-[var(--ink-muted)] truncate">
              {items.filter((i) => !i.archived).length} pieces · {outfits.length} looks
              {user?.email ? ` · ${user.email}` : ""}
            </p>
          </div>
          <button
            type="submit"
            className="h-10 px-4 sm:px-5 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Check className="w-4 h-4 text-[var(--volt)]" strokeWidth={2.5} />
            Save
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              First Name
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="w-full min-w-0 h-11 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[14px] focus:outline-none focus:border-[var(--ink)]"
            />
          </div>

          <div className="space-y-1">
            <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              @Username
            </label>
            <div className="flex items-center h-11 px-3.5 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] focus-within:border-[var(--ink)] min-w-0">
              <span className="text-[var(--ink-subtle)] font-mono text-[13px] mr-1 shrink-0">@</span>
              <input
                value={username}
                onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
                placeholder="yourhandle"
                className="w-full min-w-0 bg-transparent text-[14px] focus:outline-none"
              />
            </div>
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              City
            </label>
            <div className="flex gap-2 min-w-0">
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Mumbai, London..."
                className="flex-1 min-w-0 h-11 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[14px] focus:outline-none focus:border-[var(--ink)]"
              />
              <button
                type="button"
                onClick={() => refreshWeather(city)}
                className="w-11 h-11 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Refresh temperature"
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
      </form>

      {/* Horizontal Scrollable Style Selectors */}
      <div className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 sm:p-5 space-y-4">
        {/* Multi-select Aesthetic Vibes Bar */}
        <div className="space-y-2.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--ink-muted)] px-1">
            Style Vibes
          </p>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1.5 snap-x snap-mandatory scroll-smooth">
            {VIBES.map((v) => {
              const active = profile.preferredVibes.includes(v.value);
              return (
                <button
                  key={v.value}
                  type="button"
                  onClick={() => toggleVibe(v.value)}
                  className={cn(
                    "px-4 py-2.5 rounded-full text-[13px] font-medium whitespace-nowrap snap-start shrink-0 cursor-pointer transition-all border",
                    active
                      ? "bg-[var(--volt)] text-[#111110] border-black/10"
                      : "bg-[var(--bg-studio)] text-[var(--ink-muted)] border-transparent hover:text-[var(--ink)]"
                  )}
                >
                  {v.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Personal Color Bar */}
        <HorizontalChipBar
          label="Personal Color"
          layoutKey="profile-color-pill"
          value={profile.colorSeason ?? "Neutral / All"}
          onSelect={(val) => updateProfile({ colorSeason: val })}
          options={COLOR_SEASONS.map((cs) => ({ value: cs, label: cs }))}
        />

        {/* Silhouette Bar */}
        <HorizontalChipBar
          label="Preferred Fit"
          layoutKey="profile-fit-pill"
          accent="volt"
          value={profile.silhouette ?? "relaxed"}
          onSelect={(val) => updateProfile({ silhouette: val })}
          options={SILHOUETTES}
        />

        {/* Temperature Unit Bar */}
        <HorizontalChipBar<UserProfile["tempUnit"]>
          label="Temperature"
          layoutKey="profile-temp-pill"
          value={profile.tempUnit}
          onSelect={(val) => updateProfile({ tempUnit: val })}
          options={[
            { value: "C", label: "Celsius (°C)" },
            { value: "F", label: "Fahrenheit (°F)" },
          ]}
        />

        {/* Theme Bar */}
        <div className="space-y-2.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--ink-muted)] px-1">
            Appearance
          </p>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 snap-x">
            {(
              [
                { value: "light", label: "Light", icon: Sun },
                { value: "dark", label: "Dark", icon: Moon },
              ] as const
            ).map(({ value, label, icon: Icon }) => {
              const active = (profile.theme ?? "light") === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => updateProfile({ theme: value })}
                  className={cn(
                    "relative px-4 py-2.5 rounded-full text-[13px] font-medium whitespace-nowrap snap-start shrink-0 cursor-pointer flex items-center gap-2",
                    active
                      ? "text-[var(--bg-canvas)]"
                      : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="profile-theme-pill"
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
      </div>

      {/* Custom Collections */}
      <div className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 sm:p-5 space-y-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--ink-muted)] px-1">
          Collections
        </p>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 snap-x">
          {collections.map((col) => (
            <span
              key={col}
              className="px-3.5 py-1.5 rounded-full bg-[var(--bg-studio)] text-[12px] font-medium whitespace-nowrap snap-start shrink-0"
            >
              {col}
            </span>
          ))}
        </div>
        <div className="flex gap-2 min-w-0">
          <input
            value={newCollection}
            onChange={(e) => setNewCollection(e.target.value)}
            placeholder="New collection (e.g. Gym, Trips)"
            className="flex-1 min-w-0 h-10 px-4 rounded-full bg-[var(--bg-studio)] text-[13px] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAddCollection}
            className="h-10 px-4 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--volt)]" />
            Add
          </button>
        </div>
      </div>

      {/* Simple Data Actions */}
      <div className="flex flex-wrap items-center gap-2.5 px-1 pb-4">
        <button
          type="button"
          onClick={handleExport}
          className="h-10 px-4 rounded-full bg-[var(--bg-surface)] border border-[var(--line)] text-[12px] font-medium inline-flex items-center gap-2 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export Wardrobe
        </button>
        <button
          type="button"
          onClick={() => updateProfile({ onboardingDone: false })}
          className="h-10 px-4 rounded-full bg-[var(--bg-surface)] border border-[var(--line)] text-[12px] font-medium inline-flex items-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Setup Guide
        </button>
        {confirmClear ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                clearAllData();
                setConfirmClear(false);
              }}
              className="h-10 px-4 rounded-full bg-[#b42318] text-white text-[12px] font-medium cursor-pointer"
            >
              Confirm Clear
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="h-10 px-4 rounded-full bg-[var(--bg-studio)] text-[12px] font-medium cursor-pointer"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="h-10 px-4 rounded-full border border-[var(--line)] text-[12px] font-medium text-[#b42318] inline-flex items-center gap-2 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Closet
          </button>
        )}
      </div>
    </PageTransition>
  );
}

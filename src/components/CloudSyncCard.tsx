"use client";

import React, { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { Cloud, CloudDownload, CloudUpload, LogOut, Mail } from "lucide-react";
import { getSupabaseClient, getSupabaseConfig } from "@/lib/supabase/client";
import { pullCloudState, pushCloudState } from "@/lib/supabase/sync";
import { useWardrobe } from "@/lib/store";

export function CloudSyncCard() {
  const {
    profile,
    items,
    outfits,
    wearLogs,
    plannedLooks,
    packingLists,
    wishlist,
    feedback,
    hydrateFromCloud,
    showToast,
  } = useWardrobe();

  const { configured } = getSupabaseConfig();
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"signin" | "signup" | "magic">("signin");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => setUser(data.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_ev, session) => {
      setUser(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  if (!configured) {
    return (
      <div className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 sm:p-6 space-y-2">
        <div className="flex items-center gap-2 font-display text-[19px] font-semibold">
          <Cloud className="w-5 h-5 text-[var(--cobalt)]" />
          Supabase Cloud Sync
        </div>
        <p className="text-[13px] text-[var(--ink-muted)] leading-relaxed">
          Add <code className="font-mono text-[11px] bg-[var(--bg-studio)] px-1.5 py-0.5 rounded">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code className="font-mono text-[11px] bg-[var(--bg-studio)] px-1.5 py-0.5 rounded">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> in Vercel Environment Variables, then run{" "}
          <code className="font-mono text-[11px] bg-[var(--bg-studio)] px-1.5 py-0.5 rounded">supabase/schema.sql</code> to unlock cross-device login & backup.
        </p>
      </div>
    );
  }

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase || !email.trim()) return;
    setBusy(true);
    try {
      if (authMode === "magic") {
        const { error } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: window.location.origin + "/settings" },
        });
        if (error) showToast(error.message);
        else showToast("Magic link sent — check your inbox!", "volt");
      } else if (authMode === "signup") {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) showToast(error.message);
        else showToast("Account created! Verify email or sign in.", "volt");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) showToast(error.message);
        else showToast("Signed in to Klozt Cloud!", "volt");
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePush = async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    setBusy(true);
    const res = await pushCloudState(supabase, user.id, {
      profile,
      items,
      outfits,
      wearLogs,
      plannedLooks,
      packingLists,
      wishlist,
      feedback,
    });
    setBusy(false);
    if (res.ok) showToast("Synced local closet to Supabase!", "volt");
    else showToast(res.error || "Sync failed");
  };

  const handlePull = async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    setBusy(true);
    const res = await pullCloudState(supabase, user.id);
    setBusy(false);
    if (!res.ok) {
      showToast(res.error || "Pull failed");
      return;
    }
    if (res.data) hydrateFromCloud(res.data);
    showToast("Pulled latest closet from Supabase!", "volt");
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    showToast("Signed out");
  };

  return (
    <div className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-display text-[19px] font-semibold">
          <Cloud className="w-5 h-5 text-[var(--cobalt)]" />
          Supabase Cloud Sync
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-[var(--volt)] text-[#111110] font-mono text-[10px] font-semibold uppercase">
          {user ? "Connected" : "Ready"}
        </span>
      </div>

      {user ? (
        <div className="space-y-4">
          <p className="text-[13px] text-[var(--ink-muted)]">
            Signed in as <strong className="text-[var(--ink)]">{user.email}</strong>
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handlePush}
              className="h-10 px-4 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <CloudUpload className="w-4 h-4 text-[var(--volt)]" />
              {busy ? "Syncing..." : "Push Local → Cloud"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handlePull}
              className="h-10 px-4 rounded-full bg-[var(--bg-studio)] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <CloudDownload className="w-4 h-4" />
              Check Cloud
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="h-10 px-4 rounded-full border border-[var(--line)] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleAuth} className="space-y-3">
          <div className="flex gap-1.5">
            {(
              [
                { id: "signin", label: "Sign In" },
                { id: "signup", label: "Sign Up" },
                { id: "magic", label: "Magic Link" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setAuthMode(m.id)}
                className={
                  authMode === m.id
                    ? "px-3 py-1 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[12px] font-medium cursor-pointer"
                    : "px-3 py-1 rounded-full bg-[var(--bg-studio)] text-[var(--ink-muted)] text-[12px] font-medium cursor-pointer"
                }
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@email.com"
              className="h-11 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px]"
            />
            {authMode !== "magic" && (
              <input
                required
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 chars)"
                className="h-11 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px]"
              />
            )}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="h-10 px-5 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Mail className="w-4 h-4 text-[var(--volt)]" />
            {busy
              ? "Please wait..."
              : authMode === "magic"
                ? "Send Magic Link"
                : authMode === "signup"
                  ? "Create Account"
                  : "Sign In"}
          </button>
        </form>
      )}
    </div>
  );
}

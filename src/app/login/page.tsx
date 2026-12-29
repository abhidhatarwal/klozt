"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Cloud, Mail, Sparkles } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { useWardrobe } from "@/lib/store";
import { PageTransition } from "@/components/MotionPrimitives";

export default function LoginPage() {
  const router = useRouter();
  const { user, showToast } = useWardrobe();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup" | "magic">("signin");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase) {
      showToast("Cloud sync is not configured yet.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "magic") {
        const { error } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: `${window.location.origin}/settings` },
        });
        if (error) showToast(error.message);
        else showToast("Magic link sent — check your inbox!", "volt");
      } else if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) showToast(error.message);
        else {
          showToast("Account created! Welcome to Klozt.", "volt");
          router.push("/");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) showToast(error.message);
        else {
          showToast("Welcome back — syncing your closet!", "volt");
          router.push("/");
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageTransition className="max-w-md mx-auto py-8 space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Klozt
      </Link>

      <div className="rounded-[32px] bg-[var(--bg-surface)] border border-[var(--line)] p-6 sm:p-8 space-y-6 shadow-[0_18px_50px_rgba(17,17,16,0.06)]">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--volt)] text-[#111110] font-mono text-[10px] font-semibold uppercase tracking-[0.08em]">
            <Cloud className="w-3 h-3" />
            Klozt Cloud
          </span>
          <h1 className="font-display text-[32px] font-bold tracking-[-0.04em] leading-none">
            {user ? "You're signed in." : "Sync your closet."}
          </h1>
          <p className="text-[13px] text-[var(--ink-muted)]">
            {user
              ? `Signed in as ${user.email}. Your wardrobe syncs automatically.`
              : "Keep every garment photo, outfit, plan, and wishlist backed up across phone & laptop."}
          </p>
        </div>

        {user ? (
          <Link
            href="/wardrobe"
            className="w-full h-12 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[14px] font-medium flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-[var(--volt)]" />
            Open My Closet
          </Link>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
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
                  onClick={() => setMode(m.id)}
                  className={
                    mode === m.id
                      ? "flex-1 py-2 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[12px] font-medium cursor-pointer"
                      : "flex-1 py-2 rounded-full bg-[var(--bg-studio)] text-[var(--ink-muted)] text-[12px] font-medium cursor-pointer"
                  }
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="space-y-2.5">
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@email.com"
                className="w-full h-12 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[14px]"
              />
              {mode !== "magic" && (
                <input
                  required
                  type="password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min 6 characters)"
                  className="w-full h-12 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[14px]"
                />
              )}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full h-12 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[14px] font-medium flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Mail className="w-4 h-4 text-[var(--volt)]" />
              {busy
                ? "Please wait..."
                : mode === "magic"
                  ? "Send Magic Link"
                  : mode === "signup"
                    ? "Create Account"
                    : "Sign In"}
            </button>
          </form>
        )}
      </div>
    </PageTransition>
  );
}

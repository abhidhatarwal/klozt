"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Cloud, Mail, Sparkles, X } from "lucide-react";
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

  const handleClose = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase) {
      showToast("Cloud backup is temporarily unavailable.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "magic") {
        const { error } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: `${window.location.origin}/profile` },
        });
        if (error) showToast(error.message);
        else showToast("Sign-in link sent. Check your inbox!", "volt");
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
          showToast("Welcome back to Klozt!", "volt");
          router.push("/");
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageTransition className="max-w-md mx-auto min-h-[calc(100dvh-160px)] flex items-center justify-center">
      <div className="relative w-full rounded-[30px] bg-[var(--bg-surface)] border border-[var(--line)] p-6 sm:p-7 space-y-5 shadow-[0_18px_50px_rgba(17,17,16,0.06)]">
        {/* Close Button */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close sign in"
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[var(--bg-studio)] hover:bg-[var(--bg-stone)] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" strokeWidth={2.2} />
        </button>

        <div className="space-y-2 pr-10">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--volt)] text-[#111110] font-mono text-[10px] font-semibold uppercase tracking-[0.08em]">
            <Cloud className="w-3 h-3" />
            Klozt Account
          </span>
          <h1 className="font-display text-[32px] font-bold tracking-[-0.04em] leading-none">
            {user ? "You're signed in." : "Sync your closet."}
          </h1>
          <p className="text-[13px] text-[var(--ink-muted)]">
            {user
              ? `Signed in as ${user.email}. Your wardrobe backs up automatically.`
              : "Save your clothes, outfits, plans, and wishlist across your phone and laptop."}
          </p>
        </div>

        {user ? (
          <div className="space-y-2.5">
            <Link
              href="/wardrobe"
              className="w-full h-12 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[14px] font-medium flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-[var(--volt)]" />
              Open My Closet
            </Link>
            <button
              type="button"
              onClick={handleClose}
              className="w-full h-10 rounded-full text-[13px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              Go back
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex gap-1.5">
              {(
                [
                  { id: "signin", label: "Sign In" },
                  { id: "signup", label: "Sign Up" },
                  { id: "magic", label: "Email Link" },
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
                className="w-full h-12 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[14px] focus:outline-none focus:border-[var(--ink)]"
              />
              {mode !== "magic" && (
                <input
                  required
                  type="password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min 6 characters)"
                  className="w-full h-12 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[14px] focus:outline-none focus:border-[var(--ink)]"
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
                  ? "Send Sign-In Link"
                  : mode === "signup"
                    ? "Create Account"
                    : "Sign In"}
            </button>

            <button
              type="button"
              onClick={handleClose}
              className="w-full py-2 text-[12px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              Continue without signing in
            </button>
          </form>
        )}
      </div>
    </PageTransition>
  );
}

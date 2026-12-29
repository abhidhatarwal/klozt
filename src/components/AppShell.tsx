"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Calendar,
  Home,
  Layers,
  Moon,
  Shirt,
  Sparkles,
  Sun,
  User,
  Users,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import { cn } from "@/lib/utils";
import { springSnappy } from "./MotionPrimitives";
import { OnboardingModal } from "./OnboardingModal";

const DESKTOP_NAV = [
  { href: "/", label: "Today", icon: Home },
  { href: "/wardrobe", label: "Closet", icon: Shirt },
  { href: "/stylist", label: "Stylist", icon: Sparkles },
  { href: "/outfits", label: "Looks", icon: Layers },
  { href: "/plan", label: "Plan", icon: Calendar },
  { href: "/friends", label: "Friends", icon: Users },
  { href: "/insights", label: "Stats", icon: BarChart3 },
];

const MOBILE_NAV = [
  { href: "/", label: "Today", icon: Home },
  { href: "/wardrobe", label: "Closet", icon: Shirt },
  { href: "/stylist", label: "Stylist", icon: Sparkles },
  { href: "/friends", label: "Friends", icon: Users },
  { href: "/insights", label: "Stats", icon: BarChart3 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { toast, profile, updateProfile } = useWardrobe();
  const isDark = profile.theme === "dark";

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const isProfile = pathname.startsWith("/profile") || pathname.startsWith("/settings");

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg-canvas)] text-[var(--ink)] overflow-x-clip">
      {/* Minimal Top Header Bar */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-[var(--bg-canvas)]/84 border-b border-[var(--line)]">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-14 flex items-center justify-between gap-2 min-w-0">
          <Link
            href="/"
            className="flex items-center gap-2 shrink-0"
            aria-label="Klozt home"
          >
            <img
              src="/icon.svg"
              alt="Klozt"
              className="w-7 h-7 rounded-[8px] shadow-sm border border-black/10 shrink-0"
            />
            <span className="font-display text-[21px] font-bold tracking-[-0.04em] leading-none">
              Klozt<span className="text-[var(--cobalt)]">.</span>
            </span>
          </Link>

          {/* Desktop Centered Nav Pills */}
          <nav className="hidden md:flex items-center gap-0.5 p-1 rounded-full bg-[var(--bg-surface)] border border-[var(--line)] shadow-[0_2px_10px_rgba(17,17,16,0.03)]">
            {DESKTOP_NAV.map(({ href, label, icon: Icon }) => {
              const active = isActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "relative px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-colors flex items-center gap-1.5",
                    active
                      ? "text-[var(--ink)]"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={springSnappy}
                      className="absolute inset-0 rounded-full bg-[var(--bg-stone)]"
                    />
                  )}
                  <Icon className="w-3.5 h-3.5 relative z-10" strokeWidth={active ? 2.2 : 1.8} />
                  <span className="relative z-10">{label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right: ONLY Dark/Light toggle + Profile */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => updateProfile({ theme: isDark ? "light" : "dark" })}
              className="w-9 h-9 rounded-full bg-[var(--bg-surface)] border border-[var(--line)] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
              aria-label="Toggle dark or light mode"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <Link
              href="/profile"
              className={cn(
                "inline-flex items-center gap-1.5 h-9 px-2.5 sm:pl-2.5 sm:pr-3.5 rounded-full border text-[12px] sm:text-[13px] font-medium transition-all shrink-0 whitespace-nowrap",
                isProfile
                  ? "bg-[var(--ink)] text-[var(--bg-canvas)] border-[var(--ink)]"
                  : "bg-[var(--bg-surface)] text-[var(--ink)] border-[var(--line)] hover:border-[var(--line-strong)]"
              )}
              aria-label="Profile"
            >
              <User className="w-4 h-4 shrink-0" strokeWidth={1.9} />
              <span>Profile</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full min-w-0 max-w-6xl mx-auto px-3.5 sm:px-6 pt-3.5 sm:pt-4 pb-24 md:pb-6 overflow-x-clip">
        {children}
      </main>

      {/* Floating Glassmorphic Mobile Bottom Dock */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-[400px]"
      >
        <div className="flex items-center justify-between gap-0.5 px-1.5 py-1.5 rounded-full bg-[#111110]/94 backdrop-blur-xl shadow-[0_14px_38px_rgba(17,17,16,0.32)] border border-white/10">
          {MOBILE_NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "relative flex-1 py-2 rounded-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors",
                  active ? "text-[#111110]" : "text-white/65"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    transition={springSnappy}
                    className="absolute inset-0 rounded-full bg-[var(--volt)]"
                  />
                )}
                <Icon className="w-4 h-4 relative z-10" strokeWidth={active ? 2.2 : 1.75} />
                <span className="relative z-10 leading-none">{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* First-visit onboarding */}
      <OnboardingModal />

      {/* Floating Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.95 }}
            transition={springSnappy}
            className={cn(
              "fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-[70] px-4 py-2.5 rounded-full text-[13px] font-medium shadow-[0_12px_32px_rgba(17,17,16,0.25)] flex items-center gap-2 whitespace-nowrap max-w-[92vw] truncate",
              toast.tone === "volt"
                ? "bg-[var(--volt)] text-[#111110] border border-black/10"
                : "bg-[#111110] text-white"
            )}
          >
            <span
              className={cn(
                "w-1.5 h-1.5 rounded-full shrink-0",
                toast.tone === "volt" ? "bg-[#111110]" : "bg-[var(--volt)]"
              )}
            />
            <span className="truncate">{toast.text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

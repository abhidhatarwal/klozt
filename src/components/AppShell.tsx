"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Home,
  Layers,
  Plus,
  Settings,
  Shirt,
  Sparkles,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import { cn } from "@/lib/utils";
import { springSnappy } from "./MotionPrimitives";

const NAV_ITEMS = [
  { href: "/", label: "Today", icon: Home },
  { href: "/wardrobe", label: "Closet", icon: Shirt },
  { href: "/stylist", label: "Stylist", icon: Sparkles },
  { href: "/outfits", label: "Looks", icon: Layers },
  { href: "/insights", label: "Stats", icon: BarChart3 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { toast } = useWardrobe();

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg-canvas)] text-[var(--ink)]">
      {/* Desktop / Top Editorial Bar */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-[var(--bg-canvas)]/82 border-b border-[var(--line)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-2 group shrink-0"
            aria-label="Klozt home"
          >
            <span className="font-display text-[22px] font-bold tracking-[-0.04em] leading-none">
              Klozt<span className="text-[var(--cobalt)]">.</span>
            </span>
            <span className="hidden sm:inline-flex items-center rounded-full bg-[var(--bg-stone)] px-2 py-0.5 font-mono text-[10px] tracking-[0.06em] uppercase text-[var(--ink-muted)] group-hover:bg-[var(--volt)] group-hover:text-[var(--ink)] transition-colors">
              archive
            </span>
          </Link>

          {/* Desktop Centered Nav Pills */}
          <nav className="hidden md:flex items-center gap-1 p-1 rounded-full bg-[var(--bg-surface)] border border-[var(--line)] shadow-[0_2px_10px_rgba(17,17,16,0.03)]">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = isActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "relative px-4 py-1.5 rounded-full text-[13px] font-medium transition-colors flex items-center gap-1.5",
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

          {/* Right Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/settings"
              className={cn(
                "w-9 h-9 rounded-full border flex items-center justify-center transition-all",
                pathname.startsWith("/settings")
                  ? "bg-[var(--ink)] text-white border-[var(--ink)]"
                  : "bg-[var(--bg-surface)] text-[var(--ink-muted)] border-[var(--line)] hover:border-[var(--line-strong)] hover:text-[var(--ink)]"
              )}
              aria-label="Settings"
            >
              <Settings className="w-4 h-4" strokeWidth={1.8} />
            </Link>

            <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.96 }}>
              <Link
                href="/wardrobe/add"
                className="inline-flex items-center gap-1.5 h-9 px-3.5 sm:px-4 rounded-full bg-[var(--ink)] text-white text-[13px] font-medium hover:bg-[#232320] transition-colors shadow-[0_6px_18px_rgba(17,17,16,0.14)]"
              >
                <Plus className="w-4 h-4 text-[var(--volt)]" strokeWidth={2.5} />
                <span>Add Piece</span>
              </Link>
            </motion.div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-28 md:pb-14">
        {children}
      </main>

      {/* Floating Glassmorphic Mobile Bottom Dock */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-[400px]"
      >
        <div className="flex items-center justify-between gap-0.5 px-1.5 py-1.5 rounded-full bg-[#111110]/92 backdrop-blur-xl shadow-[0_14px_38px_rgba(17,17,16,0.28)] border border-white/10">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "relative flex-1 py-2 rounded-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors",
                  active ? "text-[var(--ink)]" : "text-white/65"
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
              "fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-[70] px-4 py-2.5 rounded-full text-[13px] font-medium shadow-[0_12px_32px_rgba(17,17,16,0.2)] flex items-center gap-2 whitespace-nowrap",
              toast.tone === "volt"
                ? "bg-[var(--volt)] text-[var(--volt-ink)] border border-black/10"
                : "bg-[var(--ink)] text-white"
            )}
          >
            <span
              className={cn(
                "w-1.5 h-1.5 rounded-full",
                toast.tone === "volt" ? "bg-[var(--ink)]" : "bg-[var(--volt)]"
              )}
            />
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

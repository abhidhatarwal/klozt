"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Archive,
  CheckSquare,
  Grid2x2,
  LayoutGrid,
  Plus,
  Search,
  SlidersHorizontal,
  WashingMachine,
  X,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import {
  CATEGORIES,
  DEFAULT_COLLECTIONS,
  OCCASIONS,
  SEASONS,
  type Category,
  type ItemStatus,
  type Occasion,
  type Season,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { ItemCard } from "@/components/ItemCard";
import { PageTransition, springSnappy } from "@/components/MotionPrimitives";

export default function WardrobePage() {
  const { items, profile, toggleItemFavorite, bulkSetStatus } = useWardrobe();

  const [category, setCategory] = useState<"all" | Category>("all");
  const [collection, setCollection] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ItemStatus>("all");
  const [seasonFilter, setSeasonFilter] = useState<"all" | Season>("all");
  const [occasionFilter, setOccasionFilter] = useState<"all" | Occasion>("all");
  const [showArchived, setShowArchived] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [compact, setCompact] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const collections = profile.customCollections ?? DEFAULT_COLLECTIONS;

  const laundryCount = useMemo(
    () => items.filter((i) => !i.archived && i.status !== "clean").length,
    [items]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (showArchived ? !item.archived : Boolean(item.archived)) return false;
      if (category !== "all" && item.category !== category) return false;
      if (collection !== "all" && !(item.collections ?? []).includes(collection)) return false;
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (
        seasonFilter !== "all" &&
        !item.seasons.includes(seasonFilter) &&
        !item.seasons.includes("all")
      ) {
        return false;
      }
      if (occasionFilter !== "all" && !item.occasions.includes(occasionFilter)) {
        return false;
      }
      if (q) {
        const hay =
          `${item.name} ${item.brand} ${item.primaryColor} ${item.subcategory} ${item.fabric} ${item.pattern} ${(item.collections ?? []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    items,
    showArchived,
    category,
    collection,
    query,
    statusFilter,
    seasonFilter,
    occasionFilter,
  ]);

  const activeFilterCount =
    (statusFilter !== "all" ? 1 : 0) +
    (seasonFilter !== "all" ? 1 : 0) +
    (occasionFilter !== "all" ? 1 : 0) +
    (collection !== "all" ? 1 : 0);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const clearFilters = () => {
    setStatusFilter("all");
    setSeasonFilter("all");
    setOccasionFilter("all");
    setCollection("all");
    setQuery("");
    setCategory("all");
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)] mb-1">
            {showArchived ? "Archived / Resold" : "Digital Archive"} · {filtered.length} pieces
          </p>
          <h1 className="font-display text-[32px] sm:text-[40px] font-semibold tracking-[-0.04em] leading-none">
            Your Closet<span className="text-[var(--cobalt)]">.</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === "laundry" ? "all" : "laundry")}
            className={cn(
              "h-9 px-3 rounded-full border text-[12px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors",
              statusFilter === "laundry"
                ? "bg-[var(--amber)] text-[var(--amber-ink)] border-[#825216]/25"
                : "bg-[var(--bg-surface)] text-[var(--ink-muted)] border-[var(--line)]"
            )}
          >
            <WashingMachine className="w-3.5 h-3.5" />
            Laundry ({laundryCount})
          </button>

          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className={cn(
              "h-9 px-3 rounded-full border text-[12px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors",
              showArchived
                ? "bg-[var(--ink)] text-[var(--bg-canvas)] border-[var(--ink)]"
                : "bg-[var(--bg-surface)] text-[var(--ink-muted)] border-[var(--line)]"
            )}
          >
            <Archive className="w-3.5 h-3.5" />
            Archive
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectMode((v) => !v);
              setSelectedIds([]);
            }}
            className={cn(
              "h-9 px-3.5 rounded-full border text-[12px] font-medium flex items-center gap-1.5 cursor-pointer",
              selectMode
                ? "bg-[var(--ink)] text-[var(--bg-canvas)] border-[var(--ink)]"
                : "bg-[var(--bg-surface)] text-[var(--ink-muted)] border-[var(--line)]"
            )}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            {selectMode ? "Done" : "Select"}
          </button>

          <button
            type="button"
            onClick={() => setCompact((v) => !v)}
            className="w-9 h-9 rounded-full bg-[var(--bg-surface)] border border-[var(--line)] flex items-center justify-center text-[var(--ink-muted)] cursor-pointer"
            aria-label="Toggle grid density"
          >
            {compact ? <LayoutGrid className="w-4 h-4" /> : <Grid2x2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Search + Filter */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--ink-subtle)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search color, brand, fabric, collection..."
            className="w-full h-11 pl-10 pr-10 rounded-full bg-[var(--bg-surface)] border border-[var(--line)] text-[14px] placeholder:text-[var(--ink-subtle)] focus:outline-none focus:border-[var(--ink)]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[var(--bg-studio)] flex items-center justify-center cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          className={cn(
            "h-11 px-4 rounded-full border text-[13px] font-medium flex items-center gap-2 cursor-pointer shrink-0",
            showFilters || activeFilterCount > 0
              ? "bg-[var(--ink)] text-[var(--bg-canvas)] border-[var(--ink)]"
              : "bg-[var(--bg-surface)] text-[var(--ink)] border-[var(--line)]"
          )}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span className="hidden sm:inline">Filter</span>
          {activeFilterCount > 0 && (
            <span className="px-1.5 rounded-full bg-[var(--volt)] text-[#111110] font-mono text-[10px] font-semibold">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Collapsible Filter Panel */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="rounded-[24px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                    Collection / Capsule
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {["all", ...collections].map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setCollection(col)}
                        className={cn(
                          "px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer",
                          collection === col
                            ? "bg-[var(--volt)] text-[#111110]"
                            : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                        )}
                      >
                        {col === "all" ? "All" : col}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                    Status
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(["all", "clean", "laundry", "dry_clean"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={cn(
                          "px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer",
                          statusFilter === st
                            ? "bg-[var(--ink)] text-[var(--bg-canvas)]"
                            : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                        )}
                      >
                        {st === "all" ? "All" : st === "dry_clean" ? "Dry Clean" : st === "laundry" ? "Laundry" : "Clean"}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                    Season
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {SEASONS.map((s) => (
                      <button
                        key={s.value}
                        type="button"
                        onClick={() => setSeasonFilter(s.value)}
                        className={cn(
                          "px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer",
                          seasonFilter === s.value
                            ? "bg-[var(--ink)] text-[var(--bg-canvas)]"
                            : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                        )}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                    Occasion
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setOccasionFilter("all")}
                      className={cn(
                        "px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer",
                        occasionFilter === "all"
                          ? "bg-[var(--ink)] text-[var(--bg-canvas)]"
                          : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                      )}
                    >
                      All
                    </button>
                    {OCCASIONS.slice(0, 5).map((o) => (
                      <button
                        key={o.value}
                        type="button"
                        onClick={() => setOccasionFilter(o.value)}
                        className={cn(
                          "px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer",
                          occasionFilter === o.value
                            ? "bg-[var(--ink)] text-[var(--bg-canvas)]"
                            : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                        )}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-[12px] font-medium text-[var(--ink-muted)] underline underline-offset-4 cursor-pointer"
                >
                  Clear all filters
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Category Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {[{ value: "all" as const, short: "All" }, ...CATEGORIES].map((cat) => {
          const active = category === cat.value;
          const count = items.filter((i) =>
            (showArchived ? Boolean(i.archived) : !i.archived) &&
            (cat.value === "all" || i.category === cat.value)
          ).length;
          return (
            <button
              key={cat.value}
              type="button"
              onClick={() => setCategory(cat.value)}
              className={cn(
                "relative px-4 py-2 rounded-full text-[13px] font-medium whitespace-nowrap cursor-pointer flex items-center gap-1.5",
                active
                  ? "text-[var(--bg-canvas)]"
                  : "text-[var(--ink-muted)] bg-[var(--bg-surface)] border border-[var(--line)]"
              )}
            >
              {active && (
                <motion.span
                  layoutId="wardrobe-cat-pill"
                  transition={springSnappy}
                  className="absolute inset-0 rounded-full bg-[var(--ink)]"
                />
              )}
              <span className="relative z-10">{cat.short}</span>
              <span
                className={cn(
                  "relative z-10 font-mono text-[10px]",
                  active ? "text-[var(--volt)]" : "text-[var(--ink-subtle)]"
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bulk Bar */}
      <AnimatePresence>
        {selectMode && selectedIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="sticky top-[74px] z-30 rounded-full bg-[#111110] text-white px-4 py-2.5 flex items-center justify-between gap-3 shadow-xl"
          >
            <span className="font-mono text-[11px] uppercase tracking-[0.06em]">
              <span className="text-[var(--volt)]">{selectedIds.length}</span> selected
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  bulkSetStatus(selectedIds, "clean");
                  setSelectedIds([]);
                  setSelectMode(false);
                }}
                className="px-3 py-1 rounded-full bg-white/15 text-[12px] font-medium cursor-pointer"
              >
                Clean
              </button>
              <button
                type="button"
                onClick={() => {
                  bulkSetStatus(selectedIds, "laundry");
                  setSelectedIds([]);
                  setSelectMode(false);
                }}
                className="px-3 py-1 rounded-full bg-[var(--volt)] text-[#111110] text-[12px] font-medium cursor-pointer"
              >
                Laundry
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Grid */}
      {filtered.length > 0 ? (
        <motion.div
          layout
          className={cn(
            "grid gap-3 sm:gap-4",
            compact
              ? "grid-cols-3 sm:grid-cols-4 md:grid-cols-5"
              : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
          )}
        >
          <AnimatePresence mode="popLayout">
            {filtered.map((item, idx) => (
              <ItemCard
                key={item.id}
                item={item}
                index={idx}
                currency={profile.currency}
                compact={compact}
                selectable={selectMode}
                selected={selectedIds.includes(item.id)}
                onToggleSelect={toggleSelect}
                onToggleFavorite={toggleItemFavorite}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      ) : (
        <div className="rounded-[28px] bg-[var(--bg-surface)] border border-dashed border-[var(--line-strong)] p-12 text-center space-y-3">
          <p className="font-display text-[20px] font-semibold">No matching pieces</p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={clearFilters}
              className="h-10 px-4 rounded-full bg-[var(--bg-studio)] text-[13px] font-medium cursor-pointer"
            >
              Reset Filters
            </button>
            <Link
              href="/wardrobe/add"
              className="h-10 px-4 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4 text-[var(--volt)]" />
              Add Piece
            </Link>
          </div>
        </div>
      )}
    </PageTransition>
  );
}

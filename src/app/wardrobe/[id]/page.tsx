"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Archive,
  ArrowLeft,
  Check,
  Heart,
  Pencil,
  Plus,
  Scissors,
  Sparkles,
  Trash2,
  UserCheck,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import { createStudioCutout } from "@/lib/background-remove";
import {
  extractIndividualGarments,
  generateStudioPhotoForPiece,
  type ExtractedGarmentDraft,
} from "@/lib/garment-crop";
import { DEFAULT_COLLECTIONS } from "@/lib/types";
import { cn, formatShortDate } from "@/lib/utils";
import { PageTransition, springSnappy } from "@/components/MotionPrimitives";
import { OutfitCollage } from "@/components/OutfitCollage";

export default function ItemDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const {
    items,
    outfits,
    profile,
    addItemsBulk,
    updateItem,
    deleteItem,
    toggleItemFavorite,
    logWearItem,
    showToast,
  } = useWardrobe();

  const item = items.find((i) => i.id === params.id);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftBrand, setDraftBrand] = useState("");
  const [draftNotes, setDraftNotes] = useState("");
  const [lentName, setLentName] = useState("");
  const [cleaningBg, setCleaningBg] = useState(false);
  const [splitting, setSplitting] = useState(false);
  const [splitStatus, setSplitStatus] = useState("");
  const [splitDrafts, setSplitDrafts] = useState<ExtractedGarmentDraft[]>([]);

  const handleSplitOutfit = async () => {
    if (!item) return;
    setSplitting(true);
    setSplitStatus("Finding each garment...");
    try {
      const drafts = await extractIndividualGarments(item.imageUrl, (m) =>
        setSplitStatus(m)
      );
      if (drafts.length === 0) {
        showToast("Could not detect separate pieces in this photo");
      } else {
        setSplitDrafts(drafts);
        showToast(`Split into ${drafts.length} separate pieces!`, "volt");
      }
    } catch {
      showToast("Split failed — try again");
    } finally {
      setSplitting(false);
    }
  };

  const handleCleanBackground = async () => {
    if (!item) return;
    setCleaningBg(true);
    try {
      const fl = await generateStudioPhotoForPiece({
        referenceUrl: item.imageUrl,
        name: item.name,
        primaryColor: item.primaryColor,
        subcategory: item.subcategory,
        visualDescription: item.notes,
      });
      if (fl.ok && fl.imageUrl) {
        updateItem(item.id, { imageUrl: fl.imageUrl });
        showToast("Replaced with new AI studio photo!", "volt");
      } else if (fl.reason === "quota_exceeded") {
        showToast("Enable image billing on Google AI Studio to generate studio photos.");
      } else {
        const studioUrl = await createStudioCutout(item.imageUrl);
        updateItem(item.id, { imageUrl: studioUrl });
        showToast("Cleaned background!", "volt");
      }
    } catch {
      showToast("Could not generate studio photo");
    } finally {
      setCleaningBg(false);
    }
  };

  const relatedOutfits = useMemo(() => {
    if (!item) return [];
    return outfits.filter((o) => o.itemIds.includes(item.id));
  }, [outfits, item]);

  if (!item) {
    return (
      <PageTransition className="py-16 text-center space-y-4">
        <p className="font-display text-[24px] font-semibold">Piece not found</p>
        <Link
          href="/wardrobe"
          className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Closet
        </Link>
      </PageTransition>
    );
  }

  const allCollections = profile.customCollections ?? DEFAULT_COLLECTIONS;

  const startEdit = () => {
    setDraftName(item.name);
    setDraftBrand(item.brand);
    setDraftNotes(item.notes);
    setEditing(true);
  };

  const saveEdit = () => {
    updateItem(item.id, {
      name: draftName.trim() || item.name,
      brand: draftBrand.trim(),
      notes: draftNotes.trim(),
    });
    setEditing(false);
    showToast("Saved changes");
  };

  const toggleCollection = (col: string) => {
    const current = item.collections ?? [];
    updateItem(item.id, {
      collections: current.includes(col)
        ? current.filter((x) => x !== col)
        : [...current, col],
    });
  };

  return (
    <PageTransition className="space-y-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/wardrobe"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
        >
          <ArrowLeft className="w-4 h-4" />
          Closet
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => toggleItemFavorite(item.id)}
            className="w-9 h-9 rounded-full bg-[var(--bg-surface)] border border-[var(--line)] flex items-center justify-center cursor-pointer"
            aria-label="Favorite"
          >
            <Heart className={cn("w-4 h-4", item.favorite && "fill-[var(--ink)]")} />
          </button>
          <button
            type="button"
            onClick={startEdit}
            className="w-9 h-9 rounded-full bg-[var(--bg-surface)] border border-[var(--line)] flex items-center justify-center cursor-pointer"
            aria-label="Edit item"
          >
            <Pencil className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-start">
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={springSnappy}
          className="md:col-span-6 relative aspect-square rounded-[32px] bg-[#F4F2EE] border border-[var(--line)] overflow-hidden p-5 flex items-center justify-center"
        >
          <img src={item.imageUrl} alt={item.name} className="w-full h-full object-contain rounded-[18px]" />
          <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-white/88 backdrop-blur-sm border border-black/5 font-mono text-[11px] text-[#6f6a63]">
            {item.code}
          </span>
          <div className="absolute top-4 right-4 flex items-center gap-1.5">
            <button
              type="button"
              disabled={splitting}
              onClick={handleSplitOutfit}
              className="h-8 px-3 rounded-full bg-[#111110] hover:bg-[#232320] text-[var(--volt)] text-[11px] font-medium inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {splitting ? splitStatus || "Splitting..." : "Split Outfit"}
            </button>
            <button
              type="button"
              disabled={cleaningBg}
              onClick={handleCleanBackground}
              className="h-8 px-3 rounded-full bg-white/92 hover:bg-white border border-black/10 text-[11px] font-medium text-[#111110] inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60"
            >
              <Scissors className="w-3.5 h-3.5" />
              {cleaningBg ? "Generating..." : "Studio Photo"}
            </button>
          </div>
          {item.archived && (
            <span className="absolute bottom-4 left-4 px-3 py-1 rounded-full bg-[#111110] text-[var(--volt)] font-mono text-[10px] uppercase">
              Archived
            </span>
          )}
          {item.lentTo && (
            <span className="absolute bottom-4 right-4 px-3 py-1 rounded-full bg-[var(--volt)] text-[#111110] font-mono text-[10px] font-semibold">
              Lent to {item.lentTo}
            </span>
          )}
        </motion.div>

        <div className="md:col-span-6 space-y-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              <span>{item.brand || item.category}</span>
              <span>·</span>
              <span>{item.subcategory}</span>
            </div>

            {editing ? (
              <div className="space-y-3 rounded-[24px] bg-[var(--bg-surface)] border border-[var(--line)] p-4">
                <input
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[var(--bg-studio)] text-[14px] font-medium"
                />
                <input
                  value={draftBrand}
                  onChange={(e) => setDraftBrand(e.target.value)}
                  placeholder="Brand"
                  className="w-full h-10 px-3 rounded-xl bg-[var(--bg-studio)] text-[13px]"
                />
                <textarea
                  rows={2}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Notes..."
                  className="w-full p-3 rounded-xl bg-[var(--bg-studio)] text-[13px] resize-none"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={saveEdit}
                    className="h-9 px-4 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 text-[var(--volt)]" />
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="h-9 px-4 rounded-full bg-[var(--bg-studio)] text-[12px] font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <h1 className="font-display text-[32px] sm:text-[38px] font-semibold tracking-[-0.035em] leading-[1.06]">
                {item.name}
              </h1>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => logWearItem(item.id)}
              className="flex-1 min-w-[140px] h-12 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[14px] font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[var(--volt)]" strokeWidth={2.5} />
              Log Wear
            </motion.button>
            <Link
              href={`/stylist?include=${item.id}`}
              className="flex-1 min-w-[150px] h-12 rounded-full bg-[var(--volt)] text-[#111110] text-[14px] font-medium flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              Style With This
            </Link>
          </div>

          {/* Metrics (NO money) */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-[20px] bg-[var(--bg-surface)] border border-[var(--line)] p-4">
              <p className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Wears</p>
              <p className="font-display text-[26px] font-semibold mt-1">{item.wearCount}</p>
            </div>
            <div className="rounded-[20px] bg-[var(--bg-surface)] border border-[var(--line)] p-4">
              <p className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Last Worn</p>
              <p className="font-display text-[20px] font-semibold mt-1.5">
                {formatShortDate(item.lastWornAt)}
              </p>
            </div>
          </div>

          {/* Details */}
          <div className="rounded-[24px] bg-[var(--bg-surface)] border border-[var(--line)] divide-y divide-[var(--line)]">
            {[
              {
                label: "Color",
                value: (
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/15"
                      style={{ backgroundColor: item.colorHex }}
                    />
                    {item.primaryColor}
                  </span>
                ),
              },
              { label: "Fabric", value: item.fabric },
              { label: "Pattern", value: item.pattern },
              { label: "Size", value: item.size },
              { label: "Seasons", value: item.seasons.join(", ") },
              { label: "Occasions", value: item.occasions.join(", ") },
            ].map((row) => (
              <div
                key={row.label}
                className="px-4 py-3 flex items-center justify-between gap-4 text-[13px]"
              >
                <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                  {row.label}
                </span>
                <span className="font-medium capitalize text-right">{row.value}</span>
              </div>
            ))}
          </div>

          {/* Collections */}
          <div className="space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              Collections
            </p>
            <div className="flex flex-wrap gap-1.5">
              {allCollections.map((col) => {
                const active = (item.collections ?? []).includes(col);
                return (
                  <button
                    key={col}
                    type="button"
                    onClick={() => toggleCollection(col)}
                    className={cn(
                      "px-3 py-1 rounded-full text-[12px] font-medium cursor-pointer",
                      active
                        ? "bg-[var(--volt)] text-[#111110]"
                        : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                    )}
                  >
                    {col}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Borrow Tracker */}
          <div className="rounded-[22px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 space-y-2.5">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              <UserCheck className="w-3.5 h-3.5" />
              Borrow / Lend
            </div>
            {item.lentTo ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px]">
                  Lent to <strong>{item.lentTo}</strong>
                  {item.lentAt ? ` · ${formatShortDate(item.lentAt)}` : ""}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    updateItem(item.id, { lentTo: null, lentAt: null });
                    showToast("Marked returned!", "volt");
                  }}
                  className="px-3 py-1 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[11px] font-medium cursor-pointer"
                >
                  Returned
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  value={lentName}
                  onChange={(e) => setLentName(e.target.value)}
                  placeholder="Friend's name..."
                  className="flex-1 h-9 px-3 rounded-full bg-[var(--bg-studio)] text-[12px] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!lentName.trim()}
                  onClick={() => {
                    updateItem(item.id, {
                      lentTo: lentName.trim(),
                      lentAt: new Date().toISOString(),
                    });
                    setLentName("");
                    showToast("Marked as lent out");
                  }}
                  className="px-3.5 h-9 rounded-full bg-[var(--bg-studio)] border border-[var(--line-strong)] text-[12px] font-medium cursor-pointer disabled:opacity-40"
                >
                  Mark Lent
                </button>
              </div>
            )}
          </div>

          {/* Archive */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                updateItem(item.id, {
                  archived: !item.archived,
                  archiveReason: item.archived ? null : "retired",
                });
                showToast(item.archived ? "Restored to closet" : "Archived piece");
              }}
              className="h-9 px-4 rounded-full bg-[var(--bg-studio)] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              {item.archived ? "Restore to Closet" : "Archive"}
            </button>

            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    deleteItem(item.id);
                    router.push("/wardrobe");
                  }}
                  className="h-9 px-4 rounded-full bg-[#b42318] text-white text-[12px] font-medium cursor-pointer"
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="h-9 px-4 rounded-full bg-[var(--bg-studio)] text-[12px] font-medium cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--ink-subtle)] hover:text-[#b42318] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )}
          </div>
        </div>
      </div>

      {splitDrafts.length > 0 && (
        <section className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[22px] font-semibold">
                Extracted {splitDrafts.length} Separate Pieces
              </h2>
              <p className="text-[12px] text-[var(--ink-muted)]">
                Save each garment individually into your closet.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const chosen = splitDrafts.filter((d) => d.selected);
                if (!chosen.length) return;
                addItemsBulk(
                  chosen.map((d) => ({
                    name: d.name,
                    imageUrl: d.imageUrl,
                    category: d.category,
                    subcategory: d.subcategory,
                    primaryColor: d.primaryColor,
                    colorHex: d.colorHex,
                    pattern: d.pattern,
                    fabric: d.fabric,
                    seasons: d.seasons,
                    occasions: d.occasions,
                    brand: "",
                    size: "M",
                    price: 0,
                    purchaseDate: new Date().toISOString().slice(0, 10),
                    status: "clean",
                    favorite: false,
                    notes: d.notes,
                    collections: ["Core Capsule"],
                  }))
                );
                setSplitDrafts([]);
                router.push("/wardrobe");
              }}
              className="h-10 px-5 rounded-full bg-[var(--volt)] text-[#111110] text-[13px] font-semibold cursor-pointer"
            >
              Save All ({splitDrafts.filter((d) => d.selected).length})
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {splitDrafts.map((d) => (
              <div
                key={d.id}
                onClick={() =>
                  setSplitDrafts((prev) =>
                    prev.map((x) => (x.id === d.id ? { ...x, selected: !x.selected } : x))
                  )
                }
                className={cn(
                  "rounded-[20px] border p-2.5 space-y-2 cursor-pointer transition-all",
                  d.selected
                    ? "border-[var(--ink)] bg-[var(--bg-surface)]"
                    : "border-[var(--line)] opacity-50"
                )}
              >
                <div className="aspect-square rounded-[14px] bg-[#F4F2EE] p-2 flex items-center justify-center relative">
                  <img src={d.imageUrl} alt={d.name} className="w-full h-full object-contain rounded-lg" />
                  <span
                    className={cn(
                      "absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center",
                      d.selected ? "bg-[#111110] text-[var(--volt)]" : "bg-white border border-black/20 text-transparent"
                    )}
                  >
                    <Check className="w-3 h-3" strokeWidth={2.5} />
                  </span>
                </div>
                <p className="text-[12px] font-medium line-clamp-1">{d.name}</p>
                <p className="font-mono text-[10px] text-[var(--ink-muted)]">{d.subcategory}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {relatedOutfits.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-[22px] font-semibold">Featured In Looks</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {relatedOutfits.map((o) => {
              const oItems = o.itemIds
                .map((id) => items.find((x) => x.id === id))
                .filter((x): x is NonNullable<typeof x> => Boolean(x));
              return (
                <Link
                  key={o.id}
                  href="/outfits"
                  className="rounded-[26px] bg-[var(--bg-surface)] border border-[var(--line)] p-3 space-y-3"
                >
                  <OutfitCollage items={oItems} />
                  <div className="px-1 flex items-center justify-between">
                    <span className="font-display text-[16px] font-semibold">{o.name}</span>
                    <span className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                      {o.occasion}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </PageTransition>
  );
}

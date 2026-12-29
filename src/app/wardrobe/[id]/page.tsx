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
  Sparkles,
  Trash2,
  UserCheck,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import {
  DEFAULT_COLLECTIONS,
  DEFAULT_LAUNDRY_LIMIT,
  STATUS_META,
  type ItemStatus,
} from "@/lib/types";
import { cn, costPerWear, formatMoney, formatShortDate } from "@/lib/utils";
import { PageTransition, springSnappy } from "@/components/MotionPrimitives";
import { OutfitCollage } from "@/components/OutfitCollage";

export default function ItemDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const {
    items,
    outfits,
    profile,
    updateItem,
    deleteItem,
    setItemStatus,
    toggleItemFavorite,
    logWearItem,
    showToast,
  } = useWardrobe();

  const item = items.find((i) => i.id === params.id);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftBrand, setDraftBrand] = useState("");
  const [draftPrice, setDraftPrice] = useState("");
  const [draftNotes, setDraftNotes] = useState("");
  const [draftCare, setDraftCare] = useState("");
  const [draftLimit, setDraftLimit] = useState("3");
  const [lentName, setLentName] = useState("");
  const [resaleInput, setResaleInput] = useState("");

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

  const limit =
    item.maxWearsBeforeLaundry ?? DEFAULT_LAUNDRY_LIMIT[item.category] ?? 3;
  const sinceWash = item.wearsSinceWash ?? 0;
  const netPrice = Math.max(0, (item.price || 0) - (item.resalePrice || 0));
  const cpw = costPerWear(netPrice, item.wearCount);
  const allCollections = profile.customCollections ?? DEFAULT_COLLECTIONS;

  const startEdit = () => {
    setDraftName(item.name);
    setDraftBrand(item.brand);
    setDraftPrice(String(item.price || ""));
    setDraftNotes(item.notes);
    setDraftCare(item.careNotes || "");
    setDraftLimit(String(limit));
    setEditing(true);
  };

  const saveEdit = () => {
    updateItem(item.id, {
      name: draftName.trim() || item.name,
      brand: draftBrand.trim(),
      price: Number(draftPrice) || 0,
      notes: draftNotes.trim(),
      careNotes: draftCare.trim(),
      maxWearsBeforeLaundry: Math.max(1, Number(draftLimit) || limit),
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
          className="md:col-span-6 relative aspect-square rounded-[32px] bg-[var(--bg-studio)] border border-[var(--line)] overflow-hidden"
        >
          <img
            src={item.imageUrl}
            alt={item.name}
            className="w-full h-full object-cover"
          />
          <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-white/88 backdrop-blur-sm border border-black/5 font-mono text-[11px] text-[#6f6a63]">
            {item.code}
          </span>
          {item.archived && (
            <span className="absolute bottom-4 left-4 px-3 py-1 rounded-full bg-[#111110] text-[var(--volt)] font-mono text-[10px] uppercase">
              Archived · {item.archiveReason || "Retired"}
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
                <div className="grid grid-cols-3 gap-2">
                  <input
                    value={draftBrand}
                    onChange={(e) => setDraftBrand(e.target.value)}
                    placeholder="Brand"
                    className="h-10 px-3 rounded-xl bg-[var(--bg-studio)] text-[12px]"
                  />
                  <input
                    type="number"
                    value={draftPrice}
                    onChange={(e) => setDraftPrice(e.target.value)}
                    placeholder="Price"
                    className="h-10 px-3 rounded-xl bg-[var(--bg-studio)] text-[12px]"
                  />
                  <input
                    type="number"
                    value={draftLimit}
                    onChange={(e) => setDraftLimit(e.target.value)}
                    placeholder="Wash limit"
                    className="h-10 px-3 rounded-xl bg-[var(--bg-studio)] text-[12px]"
                  />
                </div>
                <input
                  value={draftCare}
                  onChange={(e) => setDraftCare(e.target.value)}
                  placeholder="Care notes (e.g. cold wash)"
                  className="w-full h-10 px-3 rounded-xl bg-[var(--bg-studio)] text-[12px]"
                />
                <textarea
                  rows={2}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Styling notes..."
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

          {/* Primary Actions */}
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

          {/* Status & Smart Laundry Rule */}
          <div className="rounded-[24px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                Care & Laundry Status
              </p>
              {limit < 50 && (
                <span className="font-mono text-[10px] text-[var(--ink-subtle)]">
                  {sinceWash}/{limit} wears since wash
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {(["clean", "laundry", "dry_clean"] as ItemStatus[]).map((st) => {
                const m = STATUS_META[st];
                const active = item.status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setItemStatus(item.id, st)}
                    className={cn(
                      "px-3.5 py-1.5 rounded-full text-[12px] font-medium flex items-center gap-2 border cursor-pointer",
                      active
                        ? "border-[var(--ink)] bg-[var(--bg-surface)]"
                        : "border-transparent bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                    )}
                  >
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.dot }} />
                    {m.label}
                  </button>
                );
              })}
            </div>
            {limit < 50 && (
              <div className="h-1.5 rounded-full bg-[var(--bg-studio)] overflow-hidden">
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    sinceWash >= limit ? "bg-[#d97706]" : "bg-[var(--ink)]"
                  )}
                  style={{ width: `${Math.min(100, (sinceWash / limit) * 100)}%` }}
                />
              </div>
            )}
            {item.careNotes && (
              <p className="text-[12px] text-[var(--ink-muted)]">{item.careNotes}</p>
            )}
          </div>

          {/* Metrics */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-[20px] bg-[var(--bg-surface)] border border-[var(--line)] p-3.5">
              <p className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Wears</p>
              <p className="font-display text-[24px] font-semibold mt-1">{item.wearCount}</p>
            </div>
            <div className="rounded-[20px] bg-[var(--bg-surface)] border border-[var(--line)] p-3.5">
              <p className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Cost/Wear</p>
              <p className="font-display text-[24px] font-semibold mt-1">
                {item.price > 0 ? formatMoney(cpw, profile.currency) : "—"}
              </p>
            </div>
            <div className="rounded-[20px] bg-[var(--bg-surface)] border border-[var(--line)] p-3.5">
              <p className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Last Worn</p>
              <p className="font-display text-[17px] font-semibold mt-2">
                {formatShortDate(item.lastWornAt)}
              </p>
            </div>
          </div>

          {/* Collections */}
          <div className="space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              Collections / Capsules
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
              Borrow / Lend Tracker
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

          {/* Archive / Resell */}
          <div className="rounded-[22px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 space-y-2.5">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              <Archive className="w-3.5 h-3.5" />
              Archive / Resell
            </div>
            {item.archived ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[var(--ink-muted)]">
                  {item.archiveReason === "sold"
                    ? `Sold for ${formatMoney(item.resalePrice || 0, profile.currency)}`
                    : `Marked ${item.archiveReason}`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    updateItem(item.id, { archived: false, archiveReason: null });
                    showToast("Restored to active closet", "volt");
                  }}
                  className="px-3 py-1 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[11px] font-medium cursor-pointer"
                >
                  Restore
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <input
                  type="number"
                  value={resaleInput}
                  onChange={(e) => setResaleInput(e.target.value)}
                  placeholder={`Sale price (${profile.currency})`}
                  className="w-36 h-9 px-3 rounded-full bg-[var(--bg-studio)] text-[12px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    updateItem(item.id, {
                      archived: true,
                      archiveReason: "sold",
                      resalePrice: Number(resaleInput) || 0,
                    });
                    showToast("Moved to archive as sold");
                  }}
                  className="px-3 h-9 rounded-full bg-[var(--bg-studio)] text-[12px] font-medium cursor-pointer"
                >
                  Mark Sold
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateItem(item.id, { archived: true, archiveReason: "donated" });
                    showToast("Moved to archive as donated");
                  }}
                  className="px-3 h-9 rounded-full bg-[var(--bg-studio)] text-[12px] font-medium cursor-pointer"
                >
                  Donated
                </button>
              </div>
            )}
          </div>

          {/* Delete */}
          <div className="pt-1">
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
                Remove permanently
              </button>
            )}
          </div>
        </div>
      </div>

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

"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  Heart,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import { STATUS_META, type ItemStatus } from "@/lib/types";
import {
  cn,
  costPerWear,
  formatMoney,
  formatShortDate,
} from "@/lib/utils";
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
          className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-[var(--ink)] text-white text-[13px] font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Closet
        </Link>
      </PageTransition>
    );
  }

  const cpw = costPerWear(item.price, item.wearCount);

  const startEdit = () => {
    setDraftName(item.name);
    setDraftBrand(item.brand);
    setDraftPrice(String(item.price || ""));
    setDraftNotes(item.notes);
    setEditing(true);
  };

  const saveEdit = () => {
    updateItem(item.id, {
      name: draftName.trim() || item.name,
      brand: draftBrand.trim(),
      price: Number(draftPrice) || 0,
      notes: draftNotes.trim(),
    });
    setEditing(false);
    showToast("Saved changes");
  };

  const handleDelete = () => {
    deleteItem(item.id);
    router.push("/wardrobe");
  };

  return (
    <PageTransition className="space-y-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/wardrobe"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors"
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
            <Heart
              className={cn(
                "w-4 h-4",
                item.favorite && "fill-[var(--ink)] text-[var(--ink)]"
              )}
            />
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
        {/* Studio Image */}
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
          <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-white/88 backdrop-blur-sm border border-black/5 font-mono text-[11px] tracking-[0.06em] text-[var(--ink-muted)]">
            {item.code}
          </span>
        </motion.div>

        {/* Dossier */}
        <div className="md:col-span-6 space-y-6">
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
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={draftBrand}
                    onChange={(e) => setDraftBrand(e.target.value)}
                    placeholder="Brand"
                    className="h-10 px-3 rounded-xl bg-[var(--bg-studio)] text-[13px]"
                  />
                  <input
                    type="number"
                    value={draftPrice}
                    onChange={(e) => setDraftPrice(e.target.value)}
                    placeholder="Price"
                    className="h-10 px-3 rounded-xl bg-[var(--bg-studio)] text-[13px]"
                  />
                </div>
                <textarea
                  rows={2}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Styling notes..."
                  className="w-full p-3 rounded-xl bg-[var(--bg-studio)] text-[13px] resize-none"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={saveEdit}
                    className="h-9 px-4 rounded-full bg-[var(--ink)] text-white text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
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
              className="flex-1 min-w-[140px] h-12 rounded-full bg-[var(--ink)] text-white text-[14px] font-medium flex items-center justify-center gap-2 cursor-pointer hover:bg-[#232320] transition-colors"
            >
              <Plus className="w-4 h-4 text-[var(--volt)]" strokeWidth={2.5} />
              Log Wear
            </motion.button>
            <Link
              href={`/stylist?include=${item.id}`}
              className="flex-1 min-w-[150px] h-12 rounded-full bg-[var(--volt)] text-[var(--ink)] text-[14px] font-medium flex items-center justify-center gap-2 hover:brightness-95 transition-all"
            >
              <Sparkles className="w-4 h-4" />
              Style With This
            </Link>
          </div>

          {/* Status Toggle */}
          <div className="space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              Availability Status
            </p>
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
                      "px-3.5 py-2 rounded-full text-[12px] font-medium flex items-center gap-2 border transition-all cursor-pointer",
                      active
                        ? "border-[var(--ink)] bg-[var(--bg-surface)] shadow-sm"
                        : "border-[var(--line)] bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                    )}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: m.dot }}
                    />
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Wear Metrics */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-[20px] bg-[var(--bg-surface)] border border-[var(--line)] p-3.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                Wears
              </p>
              <p className="font-display text-[24px] font-semibold mt-1">
                {item.wearCount}
              </p>
            </div>
            <div className="rounded-[20px] bg-[var(--bg-surface)] border border-[var(--line)] p-3.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                Cost/Wear
              </p>
              <p className="font-display text-[24px] font-semibold mt-1">
                {item.price > 0 ? formatMoney(cpw, profile.currency) : "—"}
              </p>
            </div>
            <div className="rounded-[20px] bg-[var(--bg-surface)] border border-[var(--line)] p-3.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                Last Worn
              </p>
              <p className="font-display text-[17px] font-semibold mt-2">
                {formatShortDate(item.lastWornAt)}
              </p>
            </div>
          </div>

          {/* Details Table */}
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
              {
                label: "Purchase Price",
                value: item.price > 0 ? formatMoney(item.price, profile.currency) : "—",
              },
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
                <span className="font-medium capitalize text-right">
                  {row.value}
                </span>
              </div>
            ))}
          </div>

          {item.notes && !editing && (
            <p className="text-[13px] text-[var(--ink-muted)] bg-[var(--bg-studio)] rounded-2xl px-4 py-3 border border-[var(--line)]">
              {item.notes}
            </p>
          )}

          {/* Delete */}
          <div className="pt-2">
            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDelete}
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
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--ink-subtle)] hover:text-[#b42318] transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove from wardrobe
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Outfits Featuring This Piece */}
      {relatedOutfits.length > 0 && (
        <section className="space-y-4 pt-2">
          <h2 className="font-display text-[22px] font-semibold tracking-[-0.03em]">
            Featured In Looks
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {relatedOutfits.map((o) => {
              const oItems = o.itemIds
                .map((id) => items.find((x) => x.id === id))
                .filter((x): x is NonNullable<typeof x> => Boolean(x));
              return (
                <Link
                  key={o.id}
                  href="/outfits"
                  className="rounded-[26px] bg-[var(--bg-surface)] border border-[var(--line)] p-3 hover:border-[var(--line-strong)] transition-all space-y-3"
                >
                  <OutfitCollage items={oItems} />
                  <div className="px-1 flex items-center justify-between">
                    <span className="font-display text-[16px] font-semibold">
                      {o.name}
                    </span>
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

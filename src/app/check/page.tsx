"use client";

import React, { useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Plus,
  ShoppingBag,
  Trash2,
  Upload,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import { processUploadedImage } from "@/lib/color-extract";
import { evaluateShoppingItem } from "@/lib/stylist-engine";
import { CATEGORIES, type Category } from "@/lib/types";
import { cn, formatMoney } from "@/lib/utils";
import { PageTransition } from "@/components/MotionPrimitives";

export default function ShopCheckPage() {
  const {
    items,
    wishlist,
    profile,
    addWishlistItem,
    deleteWishlistItem,
    addItem,
    showToast,
  } = useWardrobe();

  const fileRef = useRef<HTMLInputElement | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("outerwear");
  const [subcategory, setSubcategory] = useState("Jacket");
  const [primaryColor, setPrimaryColor] = useState("Espresso Brown");
  const [colorHex, setColorHex] = useState("#4D372B");
  const [brand, setBrand] = useState("");
  const [price, setPrice] = useState("");

  const evaluation = useMemo(() => {
    return evaluateShoppingItem(
      { category, primaryColor, colorHex, subcategory },
      items
    );
  }, [category, colorHex, items, primaryColor, subcategory]);

  const handleFile = async (file: File) => {
    if (!file.type.startsWith("image/")) return;
    try {
      const processed = await processUploadedImage(file);
      setImageUrl(processed.dataUrl);
      setColorHex(processed.dominantHex);
      setPrimaryColor(processed.dominantColorName);
      if (!name) setName(`${processed.dominantColorName} Piece`);
      showToast("Analyzed candidate piece", "volt");
    } catch {
      showToast("Could not read photo");
    }
  };

  const handleSaveWishlist = () => {
    if (!name.trim()) return;
    addWishlistItem({
      name: name.trim(),
      imageUrl: imageUrl || "/items/olive-bomber.jpg",
      category,
      primaryColor,
      colorHex,
      brand: brand.trim(),
      price: Number(price) || 0,
      compatibilityScore: evaluation.score,
      matchingItemIds: evaluation.matchingItems.map((m) => m.id),
      notes: evaluation.verdict,
    });
  };

  return (
    <PageTransition className="space-y-8">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)] mb-1">
          Anti-Impulse Check & Wishlist
        </p>
        <h1 className="font-display text-[32px] sm:text-[42px] font-semibold tracking-[-0.04em] leading-none">
          Should I Buy This<span className="text-[var(--cobalt)]">?</span>
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Candidate Input */}
        <div className="lg:col-span-5 rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 space-y-4">
          <div
            onClick={() => fileRef.current?.click()}
            className="aspect-square max-h-[260px] w-full rounded-[22px] bg-[var(--bg-studio)] border-2 border-dashed border-[var(--line-strong)] hover:border-[var(--ink)] flex flex-col items-center justify-center overflow-hidden cursor-pointer"
          >
            {imageUrl ? (
              <img src={imageUrl} alt="Candidate" className="w-full h-full object-cover" />
            ) : (
              <div className="text-center p-6 space-y-2">
                <Upload className="w-6 h-6 mx-auto text-[var(--ink-muted)]" />
                <p className="text-[13px] font-medium">Upload store photo or screenshot</p>
                <p className="text-[11px] text-[var(--ink-subtle)]">or just pick color & category below</p>
              </div>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
            }}
          />

          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Item name (e.g. Dark Brown Leather Jacket)"
            className="w-full h-11 px-4 rounded-2xl bg-[var(--bg-studio)] text-[13px]"
          />

          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => {
                  setCategory(c.value);
                  setSubcategory(c.short);
                }}
                className={cn(
                  "px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer",
                  category === c.value
                    ? "bg-[var(--ink)] text-[var(--bg-canvas)]"
                    : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                )}
              >
                {c.short}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex items-center gap-2 h-11 px-3 rounded-2xl bg-[var(--bg-studio)]">
              <input
                type="color"
                value={colorHex}
                onChange={(e) => setColorHex(e.target.value)}
                className="w-6 h-6 rounded-full cursor-pointer"
              />
              <input
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="w-full bg-transparent text-[12px] focus:outline-none"
              />
            </div>
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder={`Price (${profile.currency})`}
              className="h-11 px-3 rounded-2xl bg-[var(--bg-studio)] text-[12px]"
            />
          </div>

          <input
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="Brand (optional)"
            className="w-full h-10 px-4 rounded-2xl bg-[var(--bg-studio)] text-[12px]"
          />

          <button
            type="button"
            disabled={!name.trim()}
            onClick={handleSaveWishlist}
            className="w-full h-11 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
          >
            <Bookmark className="w-4 h-4 text-[var(--volt)]" />
            Save to Wishlist
          </button>
        </div>

        {/* Live Verdict */}
        <div className="lg:col-span-7 space-y-5">
          <motion.div
            layout
            className="rounded-[28px] bg-[#111110] text-white p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-white/60">
                  Closet Compatibility Score
                </p>
                <p className="font-display text-[48px] font-bold leading-none mt-1 text-[var(--volt)]">
                  {evaluation.score}%
                </p>
              </div>
              <div className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center">
                {evaluation.duplicates.length > 0 ? (
                  <AlertTriangle className="w-8 h-8 text-[#f3c677]" />
                ) : (
                  <CheckCircle2 className="w-8 h-8 text-[var(--volt)]" />
                )}
              </div>
            </div>
            <p className="text-[14px] text-white/85 leading-relaxed">{evaluation.verdict}</p>
          </motion.div>

          {evaluation.duplicates.length > 0 && (
            <div className="rounded-[24px] bg-[var(--amber)] border border-[#825216]/20 p-4 space-y-2.5">
              <p className="text-[13px] font-semibold text-[var(--amber-ink)]">
                Similar pieces you already own ({evaluation.duplicates.length})
              </p>
              <div className="flex gap-2.5 overflow-x-auto no-scrollbar">
                {evaluation.duplicates.map((d) => (
                  <div key={d.id} className="w-24 shrink-0 space-y-1">
                    <img src={d.imageUrl} alt={d.name} className="w-24 h-24 rounded-2xl object-cover" />
                    <p className="text-[11px] font-medium truncate text-[var(--amber-ink)]">{d.name}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 space-y-3">
            <h2 className="font-display text-[19px] font-semibold">Pairs Best With</h2>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {evaluation.matchingItems.map((m) => (
                <div key={m.id} className="space-y-1">
                  <img
                    src={m.imageUrl}
                    alt={m.name}
                    className="w-full aspect-square rounded-2xl object-cover bg-[var(--bg-studio)]"
                  />
                  <p className="text-[10px] font-medium line-clamp-1">{m.subcategory}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Wishlist */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-[var(--cobalt)]" />
          <h2 className="font-display text-[22px] font-semibold">
            Wishlist ({wishlist.length})
          </h2>
        </div>

        {wishlist.length === 0 ? (
          <div className="rounded-[24px] bg-[var(--bg-surface)] border border-dashed border-[var(--line-strong)] p-8 text-center text-[13px] text-[var(--ink-muted)]">
            Save pieces you&apos;re eyeing here to compare compatibility before buying.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {wishlist.map((w) => (
              <div
                key={w.id}
                className="rounded-[24px] bg-[var(--bg-surface)] border border-[var(--line)] p-3.5 flex gap-3 items-center"
              >
                <img
                  src={w.imageUrl}
                  alt={w.name}
                  className="w-20 h-20 rounded-2xl object-cover bg-[var(--bg-studio)] shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="px-2 py-0.5 rounded-full bg-[var(--volt)] text-[#111110] font-mono text-[9px] font-semibold">
                      {w.compatibilityScore}% match
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteWishlistItem(w.id)}
                      className="text-[var(--ink-subtle)] hover:text-[#b42318] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-[13px] font-semibold truncate">{w.name}</p>
                  <p className="font-mono text-[10px] text-[var(--ink-muted)]">
                    {w.price > 0 ? formatMoney(w.price, profile.currency) : w.primaryColor}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      addItem({
                        name: w.name,
                        imageUrl: w.imageUrl,
                        category: w.category,
                        subcategory: w.category,
                        primaryColor: w.primaryColor,
                        colorHex: w.colorHex,
                        pattern: "Solid",
                        fabric: "Cotton",
                        seasons: ["all"],
                        occasions: ["casual"],
                        brand: w.brand,
                        size: "M",
                        price: w.price,
                        purchaseDate: new Date().toISOString().slice(0, 10),
                        status: "clean",
                        favorite: false,
                        notes: "Moved from wishlist.",
                      });
                      deleteWishlistItem(w.id);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--cobalt)] cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Bought — Move to Closet
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </PageTransition>
  );
}

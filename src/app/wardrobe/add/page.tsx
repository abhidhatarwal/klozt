"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Camera,
  Check,
  Sparkles,
  Upload,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import { processUploadedImage } from "@/lib/color-extract";
import {
  CATEGORIES,
  OCCASIONS,
  SEASONS,
  STATUS_META,
  type Category,
  type ItemStatus,
  type Occasion,
  type Season,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  editorialEase,
  PageTransition,
  springSnappy,
} from "@/components/MotionPrimitives";

export default function AddItemPage() {
  const router = useRouter();
  const { addItem, profile } = useWardrobe();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [dragging, setDragging] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanEngine, setScanEngine] = useState<"ai" | "smart-local" | null>(null);

  const [imageUrl, setImageUrl] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("top");
  const [subcategory, setSubcategory] = useState("");
  const [primaryColor, setPrimaryColor] = useState("");
  const [colorHex, setColorHex] = useState("#ECE5D5");
  const [pattern, setPattern] = useState("Solid");
  const [fabric, setFabric] = useState("Cotton");
  const [seasons, setSeasons] = useState<Season[]>(["all"]);
  const [occasions, setOccasions] = useState<Occasion[]>(["casual"]);
  const [brand, setBrand] = useState("");
  const [size, setSize] = useState("M");
  const [price, setPrice] = useState("");
  const [status, setStatus] = useState<ItemStatus>("clean");
  const [notes, setNotes] = useState("");

  const handleFile = async (file: File) => {
    if (!file.type.startsWith("image/")) return;
    setScanning(true);
    setScanEngine(null);

    try {
      const processed = await processUploadedImage(file);
      setImageUrl(processed.dataUrl);
      setColorHex(processed.dominantHex);
      setPrimaryColor(processed.dominantColorName);

      // Call Vision AI / smart tagger endpoint
      const res = await fetch("/api/ai/tag-item", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageUrl: processed.dataUrl,
          filename: file.name,
          dominantColorName: processed.dominantColorName,
          dominantHex: processed.dominantHex,
        }),
      });

      // Keep scan animation visible briefly for tactile clarity
      await new Promise((r) => setTimeout(r, 900));

      if (res.ok) {
        const tag = await res.json();
        setName(tag.name || `${processed.dominantColorName} Piece`);
        setCategory(tag.category || "top");
        setSubcategory(tag.subcategory || "");
        setPrimaryColor(tag.primaryColor || processed.dominantColorName);
        setColorHex(tag.colorHex || processed.dominantHex);
        setPattern(tag.pattern || "Solid");
        setFabric(tag.fabric || "Cotton");
        if (Array.isArray(tag.seasons) && tag.seasons.length) setSeasons(tag.seasons);
        if (Array.isArray(tag.occasions) && tag.occasions.length) setOccasions(tag.occasions);
        setNotes(tag.notes || "");
        setScanEngine(tag.engine === "ai" ? "ai" : "smart-local");
      }
    } catch {
      setName("New Wardrobe Piece");
    } finally {
      setScanning(false);
    }
  };

  const toggleSeason = (s: Season) => {
    setSeasons((prev) =>
      prev.includes(s)
        ? prev.length > 1
          ? prev.filter((x) => x !== s)
          : prev
        : [...prev, s]
    );
  };

  const toggleOccasion = (o: Occasion) => {
    setOccasions((prev) =>
      prev.includes(o)
        ? prev.length > 1
          ? prev.filter((x) => x !== o)
          : prev
        : [...prev, o]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl || !name.trim()) return;
    const saved = addItem({
      name: name.trim(),
      imageUrl,
      category,
      subcategory: subcategory.trim() || CATEGORIES.find((c) => c.value === category)?.short || "Item",
      primaryColor: primaryColor.trim() || "Neutral",
      colorHex,
      pattern: pattern.trim() || "Solid",
      fabric: fabric.trim() || "Cotton",
      seasons,
      occasions,
      brand: brand.trim(),
      size: size.trim() || "M",
      price: Number(price) || 0,
      purchaseDate: new Date().toISOString().slice(0, 10),
      status,
      favorite: false,
      notes: notes.trim(),
    });
    router.push(`/wardrobe/${saved.id}`);
  };

  return (
    <PageTransition className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/wardrobe"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Closet
        </Link>

        {scanEngine && (
          <motion.span
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--volt)] text-[var(--ink)] font-mono text-[10px] font-medium uppercase tracking-[0.06em]"
          >
            <Sparkles className="w-3 h-3" />
            {scanEngine === "ai" ? "Vision AI Tagged" : "Smart Color Tagged"}
          </motion.span>
        )}
      </div>

      <div>
        <h1 className="font-display text-[32px] sm:text-[40px] font-semibold tracking-[-0.04em] leading-none">
          Scan New Piece<span className="text-[var(--cobalt)]">.</span>
        </h1>
        <p className="text-[14px] text-[var(--ink-muted)] mt-2">
          Drop a photo or snap it live — Klozt extracts the color palette and auto-fills garment details.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Upload & AI Laser Scan Stage */}
        <div className="md:col-span-5 space-y-3">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleFile(file);
            }}
            onClick={() => !imageUrl && fileInputRef.current?.click()}
            className={cn(
              "relative aspect-[4/4.6] rounded-[28px] border-2 border-dashed overflow-hidden flex flex-col items-center justify-center transition-all",
              imageUrl
                ? "border-[var(--line)] bg-[var(--bg-studio)]"
                : dragging
                  ? "border-[var(--ink)] bg-[var(--volt)]/20 scale-[1.01] cursor-pointer"
                  : "border-[var(--line-strong)] bg-[var(--bg-surface)] hover:border-[var(--ink)] cursor-pointer"
            )}
          >
            {imageUrl ? (
              <>
                <img
                  src={imageUrl}
                  alt="Garment preview"
                  className="w-full h-full object-cover"
                />
                {/* Animated AI Scan Laser */}
                <AnimatePresence>
                  {scanning && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="absolute inset-0 bg-[#111110]/35 backdrop-blur-[2px] flex flex-col items-center justify-center"
                    >
                      <div className="absolute left-0 right-0 h-[3px] bg-[var(--volt)] shadow-[0_0_24px_6px_rgba(215,242,90,0.85)] animate-scan-laser" />
                      <div className="px-4 py-2 rounded-full bg-[var(--ink)] text-white text-[12px] font-mono uppercase tracking-[0.08em] flex items-center gap-2 shadow-xl">
                        <Sparkles className="w-3.5 h-3.5 text-[var(--volt)] animate-spin" />
                        Analyzing Garment...
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            ) : (
              <div className="p-6 text-center space-y-3">
                <div className="w-14 h-14 mx-auto rounded-full bg-[var(--bg-studio)] flex items-center justify-center">
                  <Upload className="w-6 h-6 text-[var(--ink)]" strokeWidth={1.7} />
                </div>
                <div>
                  <p className="font-display text-[17px] font-semibold">
                    Drop garment photo
                  </p>
                  <p className="text-[12px] text-[var(--ink-muted)] mt-1">
                    Flat-lay or hanger in daylight works best
                  </p>
                </div>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="h-11 rounded-full bg-[var(--ink)] text-white text-[13px] font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              <Camera className="w-4 h-4 text-[var(--volt)]" />
              Camera
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-11 rounded-full bg-[var(--bg-surface)] border border-[var(--line-strong)] text-[13px] font-medium flex items-center justify-center gap-2 hover:bg-[var(--bg-studio)] cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              {imageUrl ? "Replace" : "Gallery"}
            </button>
          </div>
        </div>

        {/* Metadata Review & Auto-Filled Form */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: editorialEase }}
          className="md:col-span-7 rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 sm:p-6 space-y-5"
        >
          <div className="space-y-1.5">
            <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              Piece Name
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Boxy Heavyweight Cream Tee"
              className={cn(
                "w-full h-11 px-4 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[14px] focus:outline-none focus:border-[var(--ink)]",
                scanning && "shimmer-bar"
              )}
            />
          </div>

          <div className="space-y-2">
            <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              Category
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setCategory(c.value)}
                  className={cn(
                    "px-3.5 py-1.5 rounded-full text-[12px] font-medium border transition-all cursor-pointer",
                    category === c.value
                      ? "bg-[var(--ink)] text-white border-[var(--ink)]"
                      : "bg-[var(--bg-studio)] text-[var(--ink-muted)] border-transparent hover:text-[var(--ink)]"
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                Color
              </label>
              <div className="flex items-center gap-2 h-11 px-3 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)]">
                <input
                  type="color"
                  value={colorHex}
                  onChange={(e) => setColorHex(e.target.value)}
                  className="w-6 h-6 rounded-full border-0 bg-transparent cursor-pointer shrink-0"
                  aria-label="Pick garment color"
                />
                <input
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  placeholder="Cream"
                  className="w-full bg-transparent text-[13px] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                Subcategory
              </label>
              <input
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                placeholder="Hoodie, Trousers..."
                className="w-full h-11 px-3.5 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px] focus:outline-none focus:border-[var(--ink)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                Fabric
              </label>
              <input
                value={fabric}
                onChange={(e) => setFabric(e.target.value)}
                placeholder="Cotton, Wool..."
                className="w-full h-11 px-3.5 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px] focus:outline-none focus:border-[var(--ink)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                Brand
              </label>
              <input
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="COS, Uniqlo U..."
                className="w-full h-11 px-3.5 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px] focus:outline-none focus:border-[var(--ink)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                Price ({profile.currency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0"
                className="w-full h-11 px-3.5 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px] focus:outline-none focus:border-[var(--ink)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                Size
              </label>
              <input
                value={size}
                onChange={(e) => setSize(e.target.value)}
                placeholder="M / 32 / 42"
                className="w-full h-11 px-3.5 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px] focus:outline-none focus:border-[var(--ink)]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              Seasons
            </label>
            <div className="flex flex-wrap gap-1.5">
              {SEASONS.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => toggleSeason(s.value)}
                  className={cn(
                    "px-3 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer",
                    seasons.includes(s.value)
                      ? "bg-[var(--volt)] text-[var(--ink)]"
                      : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              Occasions
            </label>
            <div className="flex flex-wrap gap-1.5">
              {OCCASIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => toggleOccasion(o.value)}
                  className={cn(
                    "px-3 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer",
                    occasions.includes(o.value)
                      ? "bg-[var(--ink)] text-white"
                      : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              Care Status
            </label>
            <div className="flex flex-wrap gap-2">
              {(["clean", "laundry", "dry_clean"] as ItemStatus[]).map((st) => {
                const m = STATUS_META[st];
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatus(st)}
                    className={cn(
                      "px-3 py-1.5 rounded-full text-[12px] font-medium flex items-center gap-1.5 border cursor-pointer",
                      status === st
                        ? "border-[var(--ink)] bg-[var(--bg-surface)]"
                        : "border-transparent bg-[var(--bg-studio)] text-[var(--ink-muted)]"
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

          <div className="space-y-1.5">
            <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              Styling Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Fit notes, favorite pairings..."
              className="w-full p-3.5 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px] focus:outline-none focus:border-[var(--ink)] resize-none"
            />
          </div>

          <motion.button
            type="submit"
            whileTap={{ scale: 0.97 }}
            transition={springSnappy}
            disabled={!imageUrl || !name.trim() || scanning}
            className="w-full h-12 rounded-full bg-[var(--ink)] text-white text-[14px] font-medium flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer hover:bg-[#232320] transition-colors"
          >
            <Check className="w-4 h-4 text-[var(--volt)]" strokeWidth={2.5} />
            Save to Wardrobe
          </motion.button>
        </motion.div>
      </form>
    </PageTransition>
  );
}

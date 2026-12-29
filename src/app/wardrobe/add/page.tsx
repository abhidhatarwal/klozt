"use client";

import React, { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  Link2,
  Scissors,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import { processUploadedImage } from "@/lib/color-extract";
import { removeImageBackground } from "@/lib/background-remove";
import { findPotentialDuplicates } from "@/lib/stylist-engine";
import {
  CATEGORIES,
  DEFAULT_COLLECTIONS,
  DEFAULT_LAUNDRY_LIMIT,
  OCCASIONS,
  SEASONS,
  STATUS_META,
  type Category,
  type ItemStatus,
  type Occasion,
  type Season,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { PageTransition, springSnappy } from "@/components/MotionPrimitives";

interface BatchDraft {
  id: string;
  imageUrl: string;
  originalUrl: string;
  name: string;
  category: Category;
  subcategory: string;
  primaryColor: string;
  colorHex: string;
  fabric: string;
  brand: string;
  price: number;
  seasons: Season[];
  occasions: Occasion[];
  cutoutApplied: boolean;
}

export default function AddItemPage() {
  const router = useRouter();
  const { items, addItem, addItemsBulk, profile, showToast } = useWardrobe();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<"single" | "batch" | "url">("single");
  const [dragging, setDragging] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [cuttingOut, setCuttingOut] = useState(false);
  const [scanEngine, setScanEngine] = useState<"ai" | "smart-local" | null>(null);

  // URL import state
  const [productUrl, setProductUrl] = useState("");
  const [importingUrl, setImportingUrl] = useState(false);

  // Batch queue
  const [batchQueue, setBatchQueue] = useState<BatchDraft[]>([]);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);

  // Single form state
  const [imageUrl, setImageUrl] = useState("");
  const [originalUrl, setOriginalUrl] = useState("");
  const [cutoutApplied, setCutoutApplied] = useState(false);
  const [cutoutTolerance, setCutoutTolerance] = useState(32);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("top");
  const [subcategory, setSubcategory] = useState("");
  const [primaryColor, setPrimaryColor] = useState("");
  const [colorHex, setColorHex] = useState("#ECE5D5");
  const [pattern, setPattern] = useState("Solid");
  const [fabric, setFabric] = useState("Cotton");
  const [seasons, setSeasons] = useState<Season[]>(["all"]);
  const [occasions, setOccasions] = useState<Occasion[]>(["casual"]);
  const [collections, setCollections] = useState<string[]>(["Core Capsule"]);
  const [brand, setBrand] = useState("");
  const [size, setSize] = useState("M");
  const [price, setPrice] = useState("");
  const [maxWears, setMaxWears] = useState("1");
  const [careNotes, setCareNotes] = useState("");
  const [status, setStatus] = useState<ItemStatus>("clean");
  const [notes, setNotes] = useState("");

  const availableCollections = profile.customCollections ?? DEFAULT_COLLECTIONS;

  const duplicates = useMemo(() => {
    if (!imageUrl || !primaryColor) return [];
    return findPotentialDuplicates(items, category, colorHex, subcategory);
  }, [items, imageUrl, primaryColor, category, colorHex, subcategory]);

  const scanFileToTag = async (file: File) => {
    const processed = await processUploadedImage(file);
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
    const tag = res.ok ? await res.json() : {};
    return { processed, tag };
  };

  const handleSingleFile = async (file: File) => {
    if (!file.type.startsWith("image/")) return;
    setScanning(true);
    setScanEngine(null);
    setCutoutApplied(false);
    try {
      const { processed, tag } = await scanFileToTag(file);
      setImageUrl(processed.dataUrl);
      setOriginalUrl(processed.dataUrl);
      setColorHex(tag.colorHex || processed.dominantHex);
      setPrimaryColor(tag.primaryColor || processed.dominantColorName);
      setName(tag.name || `${processed.dominantColorName} Piece`);
      const cat: Category = tag.category || "top";
      setCategory(cat);
      setMaxWears(String(DEFAULT_LAUNDRY_LIMIT[cat] ?? 3));
      setSubcategory(tag.subcategory || "");
      setPattern(tag.pattern || "Solid");
      setFabric(tag.fabric || "Cotton");
      if (Array.isArray(tag.seasons) && tag.seasons.length) setSeasons(tag.seasons);
      if (Array.isArray(tag.occasions) && tag.occasions.length) setOccasions(tag.occasions);
      setNotes(tag.notes || "");
      setScanEngine(tag.engine === "ai" ? "ai" : "smart-local");
      await new Promise((r) => setTimeout(r, 700));
    } catch {
      setName("New Wardrobe Piece");
    } finally {
      setScanning(false);
    }
  };

  const handleBatchFiles = async (files: FileList | File[]) => {
    const imgs = Array.from(files).filter((f) => f.type.startsWith("image/")).slice(0, 20);
    if (!imgs.length) return;
    setBatchProgress({ done: 0, total: imgs.length });
    const drafts: BatchDraft[] = [];

    for (let i = 0; i < imgs.length; i++) {
      try {
        const { processed, tag } = await scanFileToTag(imgs[i]);
        drafts.push({
          id: `draft-${Date.now()}-${i}`,
          imageUrl: processed.dataUrl,
          originalUrl: processed.dataUrl,
          name: tag.name || `${processed.dominantColorName} Piece`,
          category: tag.category || "top",
          subcategory: tag.subcategory || "Item",
          primaryColor: tag.primaryColor || processed.dominantColorName,
          colorHex: tag.colorHex || processed.dominantHex,
          fabric: tag.fabric || "Cotton",
          brand: "",
          price: 0,
          seasons: Array.isArray(tag.seasons) && tag.seasons.length ? tag.seasons : ["all"],
          occasions: Array.isArray(tag.occasions) && tag.occasions.length ? tag.occasions : ["casual"],
          cutoutApplied: false,
        });
      } catch {
        // skip unreadable image
      }
      setBatchProgress({ done: i + 1, total: imgs.length });
    }

    setBatchQueue((prev) => [...prev, ...drafts]);
    setBatchProgress(null);
    showToast(`Scanned ${drafts.length} photos`, "volt");
  };

  const handleToggleCutout = async () => {
    if (!originalUrl) return;
    if (cutoutApplied) {
      setImageUrl(originalUrl);
      setCutoutApplied(false);
      return;
    }
    setCuttingOut(true);
    try {
      const cleaned = await removeImageBackground(originalUrl, cutoutTolerance);
      setImageUrl(cleaned);
      setCutoutApplied(true);
      showToast("Background cleaned to studio paper", "volt");
    } catch {
      showToast("Could not clean background on this photo");
    } finally {
      setCuttingOut(false);
    }
  };

  const handleImportUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productUrl.trim()) return;
    setImportingUrl(true);
    try {
      const res = await fetch("/api/import-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: productUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not import URL");
        return;
      }
      if (data.imageUrl) {
        setImageUrl(data.imageUrl);
        setOriginalUrl(data.imageUrl);
      }
      setName(data.title || "Imported Piece");
      setBrand(data.brand || "");
      setPrice(data.price ? String(data.price) : "");
      setMode("single");
      showToast("Imported product details!", "volt");
    } catch {
      showToast("Import failed — try uploading a screenshot");
    } finally {
      setImportingUrl(false);
    }
  };

  const saveBatchAll = () => {
    if (!batchQueue.length) return;
    addItemsBulk(
      batchQueue.map((d) => ({
        name: d.name,
        imageUrl: d.imageUrl,
        category: d.category,
        subcategory: d.subcategory,
        primaryColor: d.primaryColor,
        colorHex: d.colorHex,
        pattern: "Solid",
        fabric: d.fabric,
        seasons: d.seasons,
        occasions: d.occasions,
        brand: d.brand,
        size: "M",
        price: d.price,
        purchaseDate: new Date().toISOString().slice(0, 10),
        status: "clean",
        favorite: false,
        notes: "Batch scanned with Klozt.",
        collections: ["Core Capsule"],
      }))
    );
    router.push("/wardrobe");
  };

  const handleSubmitSingle = (e: React.FormEvent) => {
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
      collections,
      brand: brand.trim(),
      size: size.trim() || "M",
      price: Number(price) || 0,
      maxWearsBeforeLaundry: Math.max(1, Number(maxWears) || DEFAULT_LAUNDRY_LIMIT[category]),
      careNotes: careNotes.trim(),
      purchaseDate: new Date().toISOString().slice(0, 10),
      status,
      favorite: false,
      notes: notes.trim(),
    });
    router.push(`/wardrobe/${saved.id}`);
  };

  return (
    <PageTransition className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/wardrobe"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Closet
        </Link>

        {/* Mode Switcher */}
        <div className="inline-flex p-1 rounded-full bg-[var(--bg-surface)] border border-[var(--line)]">
          {[
            { id: "single" as const, label: "Single Scan" },
            { id: "batch" as const, label: "Batch Upload" },
            { id: "url" as const, label: "Store Link" },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={cn(
                "relative px-3.5 py-1.5 rounded-full text-[12px] font-medium cursor-pointer transition-colors",
                mode === m.id ? "text-[var(--bg-canvas)]" : "text-[var(--ink-muted)]"
              )}
            >
              {mode === m.id && (
                <motion.span
                  layoutId="add-mode-pill"
                  transition={springSnappy}
                  className="absolute inset-0 rounded-full bg-[var(--ink)]"
                />
              )}
              <span className="relative z-10">{m.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <h1 className="font-display text-[32px] sm:text-[40px] font-semibold tracking-[-0.04em] leading-none">
          Add to Klozt<span className="text-[var(--cobalt)]">.</span>
        </h1>
        <p className="text-[14px] text-[var(--ink-muted)] mt-2">
          Auto-tag photos, clean up backgrounds into studio cutouts, import store links, or batch-upload 20 pieces at once.
        </p>
      </div>

      {mode === "url" && (
        <form
          onSubmit={handleImportUrl}
          className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-[14px] font-semibold">
            <Link2 className="w-4 h-4 text-[var(--cobalt)]" />
            Paste Product Link (Zara, Uniqlo, H&M, Shopify, etc.)
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              required
              type="url"
              value={productUrl}
              onChange={(e) => setProductUrl(e.target.value)}
              placeholder="https://www.uniqlo.com/..."
              className="flex-1 h-12 px-4 rounded-full bg-[var(--bg-studio)] border border-[var(--line)] text-[14px] focus:outline-none focus:border-[var(--ink)]"
            />
            <button
              type="submit"
              disabled={importingUrl}
              className="h-12 px-6 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium cursor-pointer disabled:opacity-50"
            >
              {importingUrl ? "Fetching..." : "Import Piece"}
            </button>
          </div>
          <p className="text-[11px] text-[var(--ink-subtle)]">
            Pulls the official product photo, title, brand & price when the store allows OpenGraph metadata.
          </p>
        </form>
      )}

      {mode === "batch" && (
        <div className="space-y-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files?.length) void handleBatchFiles(e.dataTransfer.files);
            }}
            onClick={() => {
              const el = document.getElementById("batch-file-input") as HTMLInputElement | null;
              el?.click();
            }}
            className={cn(
              "rounded-[28px] border-2 border-dashed p-10 text-center cursor-pointer transition-all space-y-3",
              dragging
                ? "border-[var(--ink)] bg-[var(--volt)]/20"
                : "border-[var(--line-strong)] bg-[var(--bg-surface)] hover:border-[var(--ink)]"
            )}
          >
            <Upload className="w-7 h-7 mx-auto text-[var(--ink)]" />
            <p className="font-display text-[20px] font-semibold">
              Drop up to 20 garment photos
            </p>
            <p className="text-[12px] text-[var(--ink-muted)]">
              Auto-compressed, stored in IndexedDB (no 5MB limit), and color-tagged automatically.
            </p>
            <input
              id="batch-file-input"
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) void handleBatchFiles(e.target.files);
              }}
            />
          </div>

          {batchProgress && (
            <div className="rounded-full bg-[var(--bg-studio)] p-1 border border-[var(--line)]">
              <div
                className="h-3 rounded-full bg-[var(--volt)] transition-all"
                style={{ width: `${(batchProgress.done / batchProgress.total) * 100}%` }}
              />
              <p className="text-center font-mono text-[10px] py-1 text-[var(--ink-muted)]">
                Scanning {batchProgress.done} / {batchProgress.total}...
              </p>
            </div>
          )}

          {batchQueue.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase text-[var(--ink-muted)]">
                  Ready to save · {batchQueue.length} pieces
                </span>
                <button
                  type="button"
                  onClick={saveBatchAll}
                  className="h-10 px-5 rounded-full bg-[var(--volt)] text-[#111110] text-[13px] font-semibold cursor-pointer shadow"
                >
                  Save All ({batchQueue.length}) to Closet
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {batchQueue.map((draft) => (
                  <div
                    key={draft.id}
                    className="rounded-[22px] bg-[var(--bg-surface)] border border-[var(--line)] p-3 flex gap-3 items-center"
                  >
                    <img
                      src={draft.imageUrl}
                      alt={draft.name}
                      className="w-20 h-20 rounded-xl object-cover bg-[var(--bg-studio)] shrink-0"
                    />
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <input
                        value={draft.name}
                        onChange={(e) =>
                          setBatchQueue((prev) =>
                            prev.map((x) =>
                              x.id === draft.id ? { ...x, name: e.target.value } : x
                            )
                          )
                        }
                        className="w-full text-[13px] font-medium bg-[var(--bg-studio)] px-2.5 py-1 rounded-lg focus:outline-none"
                      />
                      <select
                        value={draft.category}
                        onChange={(e) =>
                          setBatchQueue((prev) =>
                            prev.map((x) =>
                              x.id === draft.id
                                ? { ...x, category: e.target.value as Category }
                                : x
                            )
                          )
                        }
                        className="w-full text-[11px] font-mono bg-[var(--bg-studio)] px-2 py-1 rounded-lg"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[var(--ink-muted)]">
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/15"
                            style={{ backgroundColor: draft.colorHex }}
                          />
                          {draft.primaryColor}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setBatchQueue((prev) => prev.filter((x) => x.id !== draft.id))
                          }
                          className="text-[var(--ink-subtle)] hover:text-[#b42318] cursor-pointer"
                          aria-label="Remove draft"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {mode === "single" && (
        <form onSubmit={handleSubmitSingle} className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Upload + Studio Cutout Stage */}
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
                if (file) void handleSingleFile(file);
              }}
              onClick={() => !imageUrl && fileInputRef.current?.click()}
              className={cn(
                "relative aspect-[4/4.6] rounded-[28px] border-2 border-dashed overflow-hidden flex flex-col items-center justify-center transition-all",
                imageUrl
                  ? "border-[var(--line)] bg-[var(--bg-studio)]"
                  : dragging
                    ? "border-[var(--ink)] bg-[var(--volt)]/20 cursor-pointer"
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
                  <AnimatePresence>
                    {scanning && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 bg-[#111110]/35 backdrop-blur-[2px] flex items-center justify-center"
                      >
                        <div className="absolute left-0 right-0 h-[3px] bg-[var(--volt)] shadow-[0_0_24px_6px_rgba(215,242,90,0.85)] animate-scan-laser" />
                        <div className="px-4 py-2 rounded-full bg-[#111110] text-white text-[12px] font-mono uppercase flex items-center gap-2">
                          <Sparkles className="w-3.5 h-3.5 text-[var(--volt)] animate-spin" />
                          Analyzing...
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              ) : (
                <div className="p-6 text-center space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-full bg-[var(--bg-studio)] flex items-center justify-center">
                    <Upload className="w-6 h-6 text-[var(--ink)]" />
                  </div>
                  <p className="font-display text-[17px] font-semibold">
                    Drop garment photo
                  </p>
                  <p className="text-[12px] text-[var(--ink-muted)]">
                    Snap flat on a bed, floor, or light wall
                  </p>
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
                if (file) void handleSingleFile(file);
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
                if (file) void handleSingleFile(file);
              }}
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="h-11 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium flex items-center justify-center gap-2 cursor-pointer"
              >
                <Camera className="w-4 h-4 text-[var(--volt)]" />
                Camera
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-11 rounded-full bg-[var(--bg-surface)] border border-[var(--line-strong)] text-[13px] font-medium flex items-center justify-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                {imageUrl ? "Replace" : "Gallery"}
              </button>
            </div>

            {/* Client-Side Studio Cutout Tool */}
            {imageUrl && originalUrl.startsWith("data:") && (
              <div className="rounded-[20px] bg-[var(--bg-surface)] border border-[var(--line)] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={cuttingOut}
                    onClick={handleToggleCutout}
                    className={cn(
                      "px-3 py-1.5 rounded-full text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer",
                      cutoutApplied
                        ? "bg-[var(--volt)] text-[#111110]"
                        : "bg-[var(--bg-studio)] text-[var(--ink)]"
                    )}
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    {cuttingOut
                      ? "Cutting out..."
                      : cutoutApplied
                        ? "Restore Original"
                        : "Auto-Cut Background"}
                  </button>
                  <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                    tol {cutoutTolerance}
                  </span>
                </div>
                <input
                  type="range"
                  min={14}
                  max={68}
                  value={cutoutTolerance}
                  onChange={(e) => setCutoutTolerance(Number(e.target.value))}
                  className="w-full accent-[#111110] cursor-pointer"
                />
              </div>
            )}

            {/* Duplicate Warning */}
            {duplicates.length > 0 && (
              <div className="rounded-[20px] bg-[var(--amber)] border border-[#825216]/20 p-3.5 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[var(--amber-ink)] shrink-0 mt-0.5" />
                <div className="text-[12px] text-[var(--amber-ink)]">
                  <p className="font-semibold">Similar piece already in closet</p>
                  <p className="opacity-85">
                    Matches {duplicates.slice(0, 2).map((d) => d.name).join(", ")}.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Form Fields */}
          <div className="md:col-span-7 rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 sm:p-6 space-y-5">
            {scanEngine && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--volt)] text-[#111110] font-mono text-[10px] font-medium uppercase">
                <Sparkles className="w-3 h-3" />
                {scanEngine === "ai" ? "Vision AI Tagged" : "Smart Color Tagged"}
              </span>
            )}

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
                    onClick={() => {
                      setCategory(c.value);
                      setMaxWears(String(DEFAULT_LAUNDRY_LIMIT[c.value] ?? 3));
                    }}
                    className={cn(
                      "px-3.5 py-1.5 rounded-full text-[12px] font-medium cursor-pointer",
                      category === c.value
                        ? "bg-[var(--ink)] text-[var(--bg-canvas)]"
                        : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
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
                  className="w-full h-11 px-3.5 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                  Fabric
                </label>
                <input
                  value={fabric}
                  onChange={(e) => setFabric(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px]"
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
                  className="w-full h-11 px-3.5 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                  Price ({profile.currency})
                </label>
                <input
                  type="number"
                  min="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0"
                  className="w-full h-11 px-3.5 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                  Wears Before Wash
                </label>
                <input
                  type="number"
                  min="1"
                  max="99"
                  value={maxWears}
                  onChange={(e) => setMaxWears(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px]"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                Collections / Capsules
              </label>
              <div className="flex flex-wrap gap-1.5">
                {availableCollections.map((col) => {
                  const active = collections.includes(col);
                  return (
                    <button
                      key={col}
                      type="button"
                      onClick={() =>
                        setCollections((prev) =>
                          prev.includes(col) ? prev.filter((x) => x !== col) : [...prev, col]
                        )
                      }
                      className={cn(
                        "px-3 py-1 rounded-full text-[12px] font-medium cursor-pointer",
                        active ? "bg-[var(--volt)] text-[#111110]" : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                      )}
                    >
                      {col}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                  Seasons
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {SEASONS.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      onClick={() =>
                        setSeasons((prev) =>
                          prev.includes(s.value)
                            ? prev.length > 1
                              ? prev.filter((x) => x !== s.value)
                              : prev
                            : [...prev, s.value]
                        )
                      }
                      className={cn(
                        "px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer",
                        seasons.includes(s.value)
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
                <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                  Occasions
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {OCCASIONS.slice(0, 6).map((o) => (
                    <button
                      key={o.value}
                      type="button"
                      onClick={() =>
                        setOccasions((prev) =>
                          prev.includes(o.value)
                            ? prev.length > 1
                              ? prev.filter((x) => x !== o.value)
                              : prev
                            : [...prev, o.value]
                        )
                      }
                      className={cn(
                        "px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer",
                        occasions.includes(o.value)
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

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                  Size
                </label>
                <input
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                  Care Notes
                </label>
                <input
                  value={careNotes}
                  onChange={(e) => setCareNotes(e.target.value)}
                  placeholder="Cold wash, hang dry"
                  className="w-full h-10 px-3.5 rounded-2xl bg-[var(--bg-studio)] border border-[var(--line)] text-[13px]"
                />
              </div>
            </div>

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
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.dot }} />
                    {m.label}
                  </button>
                );
              })}
            </div>

            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              transition={springSnappy}
              disabled={!imageUrl || !name.trim() || scanning}
              className="w-full h-12 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[14px] font-medium flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
            >
              <Check className="w-4 h-4 text-[var(--volt)]" strokeWidth={2.5} />
              Save to Wardrobe
            </motion.button>
          </div>
        </form>
      )}
    </PageTransition>
  );
}

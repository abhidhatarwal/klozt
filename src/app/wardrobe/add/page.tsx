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
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import { processUploadedImage } from "@/lib/color-extract";
import {
  extractIndividualGarments,
  generateStudioPhotoForPiece,
  readHighResDataUrl,
  type ExtractedGarmentDraft,
} from "@/lib/garment-crop";
import { findPotentialDuplicates } from "@/lib/stylist-engine";
import {
  CATEGORIES,
  DEFAULT_COLLECTIONS,
  OCCASIONS,
  SEASONS,
  type Category,
  type Occasion,
  type Season,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { PageTransition, springSnappy } from "@/components/MotionPrimitives";

interface BatchDraft {
  id: string;
  imageUrl: string;
  name: string;
  category: Category;
  subcategory: string;
  primaryColor: string;
  colorHex: string;
  fabric: string;
  seasons: Season[];
  occasions: Occasion[];
}

export default function AddItemPage() {
  const router = useRouter();
  const { items, addItem, addItemsBulk, profile, showToast } = useWardrobe();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<"extract" | "batch" | "url">("extract");
  const [dragging, setDragging] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState("Scanning outfit...");

  // Extracted multi-garment review list
  const [sourcePhoto, setSourcePhoto] = useState("");
  const [extracted, setExtracted] = useState<ExtractedGarmentDraft[]>([]);
  const [cleaningId, setCleaningId] = useState<string | null>(null);

  // URL import state (single OR multiple links at once!)
  const [productUrl, setProductUrl] = useState("");
  const [importingUrl, setImportingUrl] = useState(false);
  const [urlProgress, setUrlProgress] = useState<{ done: number; total: number } | null>(null);
  const [urlDrafts, setUrlDrafts] = useState<
    {
      id: string;
      selected: boolean;
      imageUrl: string;
      name: string;
      brand: string;
      category: Category;
      subcategory: string;
      primaryColor: string;
      colorHex: string;
      pattern: string;
      fabric: string;
      seasons: Season[];
      occasions: Occasion[];
      notes: string;
      partialFromLink?: boolean;
    }[]
  >([]);
  const [importNote, setImportNote] = useState("");
  const [generatingSingleStudio, setGeneratingSingleStudio] = useState(false);

  // Single manual fallback form (used after URL import or when user wants 1 piece)
  const [singleForm, setSingleForm] = useState(false);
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
  const [collections, setCollections] = useState<string[]>(["Core Capsule"]);
  const [brand, setBrand] = useState("");
  const [size, setSize] = useState("M");
  const [notes, setNotes] = useState("");

  // Batch queue
  const [batchQueue, setBatchQueue] = useState<BatchDraft[]>([]);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);

  const availableCollections = profile.customCollections ?? DEFAULT_COLLECTIONS;
  const selectedExtracted = useMemo(
    () => extracted.filter((e) => e.selected),
    [extracted]
  );

  const duplicates = useMemo(() => {
    if (!imageUrl || !primaryColor) return [];
    return findPotentialDuplicates(items, category, colorHex, subcategory);
  }, [items, imageUrl, primaryColor, category, colorHex, subcategory]);

  const handleOutfitPhoto = async (file: File) => {
    if (!file.type.startsWith("image/")) return;
    setScanning(true);
    setExtracted([]);
    setSingleForm(false);
    setScanStatus("Reading high-res photo...");

    try {
      const highRes = await readHighResDataUrl(file);
      setSourcePhoto(highRes);

      const drafts = await extractIndividualGarments(highRes, (msg) =>
        setScanStatus(msg)
      );

      if (drafts.length > 0) {
        setExtracted(drafts);
        showToast(
          `Found ${drafts.length} separate ${drafts.length === 1 ? "piece" : "pieces"}!`,
          "volt"
        );
      } else {
        // Graceful fallback to single-item form if AI returned no bounding boxes
        const processed = await processUploadedImage(file);
        setImageUrl(processed.dataUrl);
        setColorHex(processed.dominantHex);
        setPrimaryColor(processed.dominantColorName);
        setName("Clothing Piece");
        setSingleForm(true);
      }
    } catch {
      showToast("Could not analyze photo. Try again.");
    } finally {
      setScanning(false);
    }
  };

  const handleRetryStudioPiece = async (draft: ExtractedGarmentDraft) => {
    setCleaningId(draft.id);
    try {
      const fl = await generateStudioPhotoForPiece({
        referenceUrl: draft.cropUrl,
        name: draft.name,
        primaryColor: draft.primaryColor,
        subcategory: draft.subcategory,
        visualDescription: draft.visualDescription,
      });
      if (fl.ok && fl.imageUrl) {
        setExtracted((prev) =>
          prev.map((x) =>
            x.id === draft.id
              ? {
                  ...x,
                  imageUrl: fl.imageUrl!,
                  studioGenerated: true,
                  studioError: undefined,
                  selected: true,
                }
              : x
          )
        );
        showToast(`Generated studio photo for ${draft.name}!`, "volt");
      } else if (fl.reason === "quota_exceeded") {
        showToast("Daily free studio photo limit reached. Try again tomorrow.");
      } else {
        showToast("Could not generate studio photo yet. Try again.");
      }
    } finally {
      setCleaningId(null);
    }
  };

  const quotaBlocked = useMemo(
    () => extracted.some((d) => d.studioError === "quota_exceeded"),
    [extracted]
  );

  const handleSaveExtracted = () => {
    if (!selectedExtracted.length) return;
    addItemsBulk(
      selectedExtracted.map((d) => ({
        name: d.name.trim() || "Clothing Piece",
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
    router.push("/wardrobe");
  };

  const handleBatchFiles = async (files: FileList | File[]) => {
    const imgs = Array.from(files).filter((f) => f.type.startsWith("image/")).slice(0, 15);
    if (!imgs.length) return;
    setBatchProgress({ done: 0, total: imgs.length });
    const allDrafts: BatchDraft[] = [];

    for (let i = 0; i < imgs.length; i++) {
      try {
        const highRes = await readHighResDataUrl(imgs[i]);
        const pieces = await extractIndividualGarments(highRes);
        if (pieces.length > 0) {
          pieces.forEach((p) =>
            allDrafts.push({
              id: p.id,
              imageUrl: p.imageUrl,
              name: p.name,
              category: p.category,
              subcategory: p.subcategory,
              primaryColor: p.primaryColor,
              colorHex: p.colorHex,
              fabric: p.fabric,
              seasons: p.seasons,
              occasions: p.occasions,
            })
          );
        }
      } catch {
        // skip unreadable
      }
      setBatchProgress({ done: i + 1, total: imgs.length });
    }

    setBatchQueue((prev) => [...prev, ...allDrafts]);
    setBatchProgress(null);
    showToast(`Extracted ${allDrafts.length} separate pieces!`, "volt");
  };

  const handleImportUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const matches = productUrl.match(/https?:\/\/[^\s,;"'<>]+/gi) || [];
    const urls = Array.from(new Set(matches.map((u) => u.replace(/[).,;]+$/, "")))).slice(0, 10);
    if (urls.length === 0) {
      showToast("Paste at least one valid https:// product link.");
      return;
    }

    setImportingUrl(true);
    setImportNote("");

    // Single link: open full single-item review form
    if (urls.length === 1) {
      try {
        const res = await fetch("/api/import-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: urls[0] }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Could not import URL");
          return;
        }
        if (data.imageUrl) setImageUrl(data.imageUrl);
        setName(data.title || "Imported Piece");
        setBrand(data.brand || "");
        if (data.category) setCategory(data.category as Category);
        if (data.subcategory) setSubcategory(data.subcategory);
        if (data.primaryColor) setPrimaryColor(data.primaryColor);
        if (data.colorHex) setColorHex(data.colorHex);
        if (data.pattern) setPattern(data.pattern);
        if (data.fabric) setFabric(data.fabric);
        if (Array.isArray(data.seasons) && data.seasons.length) setSeasons(data.seasons as Season[]);
        if (Array.isArray(data.occasions) && data.occasions.length) setOccasions(data.occasions as Occasion[]);
        if (data.visualDescription || data.notes) setNotes(data.notes || data.visualDescription || "");
        if (data.partialFromLink) {
          setImportNote(
            data.studioGenerated
              ? "This store limited direct reading, so Klozt read the link details and created a studio preview. Double check the details or swap with a screenshot."
              : "This store limited direct reading, so Klozt filled the details from the link. Upload a screenshot if you want an exact photo."
          );
        }
        setSingleForm(true);
        setMode("extract");
        showToast("Imported product details!", "volt");
      } catch {
        showToast("Import failed. Try uploading a photo");
      } finally {
        setImportingUrl(false);
      }
      return;
    }

    // Multiple links: extract EVERY product individually with progress bar
    setUrlDrafts([]);
    setUrlProgress({ done: 0, total: urls.length });
    const imported: typeof urlDrafts = [];
    let failedCount = 0;

    for (let i = 0; i < urls.length; i++) {
      try {
        const res = await fetch("/api/import-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: urls[i] }),
        });
        if (!res.ok) {
          failedCount++;
        } else {
          const data = await res.json();
          imported.push({
            id: `url-${Date.now()}-${i}`,
            selected: true,
            imageUrl: data.imageUrl || "/icon.svg",
            name: data.title || "Imported Piece",
            brand: data.brand || "",
            category: (data.category as Category) || "top",
            subcategory: data.subcategory || "Item",
            primaryColor: data.primaryColor || "Neutral",
            colorHex: data.colorHex || "#8A857D",
            pattern: data.pattern || "Solid",
            fabric: data.fabric || "Cotton",
            seasons:
              Array.isArray(data.seasons) && data.seasons.length
                ? (data.seasons as Season[])
                : ["all"],
            occasions:
              Array.isArray(data.occasions) && data.occasions.length
                ? (data.occasions as Occasion[])
                : ["casual"],
            notes: data.notes || data.visualDescription || "",
            partialFromLink: Boolean(data.partialFromLink),
          });
        }
      } catch {
        failedCount++;
      }
      setUrlProgress({ done: i + 1, total: urls.length });
    }

    setUrlDrafts(imported);
    setUrlProgress(null);
    setImportingUrl(false);
    if (imported.length > 0) {
      showToast(
        failedCount > 0
          ? `Imported ${imported.length} items (${failedCount} skipped)`
          : `Imported ${imported.length} items!`,
        "volt"
      );
    } else {
      showToast("Could not read those links. Try uploading screenshots.");
    }
  };

  const handleSaveUrlDrafts = () => {
    const chosen = urlDrafts.filter((d) => d.selected);
    if (!chosen.length) return;
    addItemsBulk(
      chosen.map((d) => ({
        name: d.name.trim() || "Imported Piece",
        imageUrl: d.imageUrl,
        category: d.category,
        subcategory: d.subcategory,
        primaryColor: d.primaryColor,
        colorHex: d.colorHex,
        pattern: d.pattern,
        fabric: d.fabric,
        seasons: d.seasons,
        occasions: d.occasions,
        brand: d.brand,
        size: "M",
        price: 0,
        purchaseDate: new Date().toISOString().slice(0, 10),
        status: "clean",
        favorite: false,
        notes: d.notes,
        collections: ["Core Capsule"],
      }))
    );
    router.push("/wardrobe");
  };

  const handleGenerateSingleStudio = async () => {
    if (!name.trim()) return;
    setGeneratingSingleStudio(true);
    try {
      const fl = await generateStudioPhotoForPiece({
        referenceUrl: imageUrl || "data:image/jpeg;base64,",
        name: name.trim(),
        primaryColor: primaryColor.trim() || "Neutral",
        subcategory: subcategory.trim() || "Garment",
        visualDescription: notes.trim(),
      });
      if (fl.ok && fl.imageUrl) {
        setImageUrl(fl.imageUrl);
        showToast("Generated fresh studio photo!", "volt");
      } else {
        showToast("Could not generate studio photo right now. Try again.");
      }
    } finally {
      setGeneratingSingleStudio(false);
    }
  };

  const handleSubmitSingle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl || !name.trim()) return;
    const saved = addItem({
      name: name.trim(),
      imageUrl,
      category,
      subcategory:
        subcategory.trim() ||
        CATEGORIES.find((c) => c.value === category)?.short ||
        "Item",
      primaryColor: primaryColor.trim() || "Neutral",
      colorHex,
      pattern: pattern.trim() || "Solid",
      fabric: fabric.trim() || "Cotton",
      seasons,
      occasions,
      collections,
      brand: brand.trim(),
      size: size.trim() || "M",
      price: 0,
      purchaseDate: new Date().toISOString().slice(0, 10),
      status: "clean",
      favorite: false,
      notes: notes.trim(),
    });
    router.push(`/wardrobe/${saved.id}`);
  };

  return (
    <PageTransition className="space-y-4 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/wardrobe"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Closet
        </Link>

        <div className="inline-flex p-1 rounded-full bg-[var(--bg-surface)] border border-[var(--line)]">
          {[
            { id: "extract" as const, label: "Extract Outfit" },
            { id: "batch" as const, label: "Batch Photos" },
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
          Add Clothes<span className="text-[var(--cobalt)]">.</span>
        </h1>
        <p className="text-[13px] sm:text-[14px] text-[var(--ink-muted)] mt-1.5">
          Upload any outfit or mirror photo. Klozt picks out every separate piece (blazer, shirt, pants, shoes) and saves each one individually.
        </p>
      </div>

      {/* Store Link Import (single OR multiple links) */}
      {mode === "url" && (
        <div className="space-y-4">
          <form
            onSubmit={handleImportUrl}
            className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 sm:p-6 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[14px] font-semibold">
                <Link2 className="w-4 h-4 text-[var(--cobalt)]" />
                Paste One or Multiple Product Links
              </div>
              <span className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                Up to 10 links at once
              </span>
            </div>
            <textarea
              required
              rows={4}
              value={productUrl}
              onChange={(e) => setProductUrl(e.target.value)}
              placeholder={"https://www.myntra.com/...\nhttps://www.zara.com/...\n(One link per line, or separated by spaces)"}
              className="w-full p-4 rounded-[20px] bg-[var(--bg-studio)] border border-[var(--line)] text-[14px] focus:outline-none focus:border-[var(--ink)] resize-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12px] text-[var(--ink-muted)]">
                Each link is analyzed separately with AI details and a studio photo.
              </p>
              <button
                type="submit"
                disabled={importingUrl}
                className="h-11 px-6 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium cursor-pointer disabled:opacity-50 shrink-0"
              >
                {importingUrl
                  ? urlProgress
                    ? `Reading ${urlProgress.done}/${urlProgress.total}...`
                    : "Reading..."
                  : "Import Links"}
              </button>
            </div>
          </form>

          {urlProgress && (
            <div className="rounded-[20px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 space-y-2">
              <div className="h-2.5 rounded-full bg-[var(--bg-studio)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--volt)] transition-all"
                  style={{ width: `${(urlProgress.done / urlProgress.total) * 100}%` }}
                />
              </div>
              <p className="text-center font-mono text-[11px] text-[var(--ink-muted)]">
                Extracting product {urlProgress.done} / {urlProgress.total}...
              </p>
            </div>
          )}

          {urlDrafts.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-[21px] font-semibold">
                  Imported {urlDrafts.length} Separate{" "}
                  {urlDrafts.length === 1 ? "Item" : "Items"}
                </h2>
                <button
                  type="button"
                  disabled={urlDrafts.filter((d) => d.selected).length === 0}
                  onClick={handleSaveUrlDrafts}
                  className="h-10 px-5 rounded-full bg-[var(--volt)] text-[#111110] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Check className="w-4 h-4" strokeWidth={2.5} />
                  Save Selected ({urlDrafts.filter((d) => d.selected).length})
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {urlDrafts.map((draft) => (
                  <div
                    key={draft.id}
                    className={cn(
                      "rounded-[24px] bg-[var(--bg-surface)] border p-3.5 space-y-3 transition-all",
                      draft.selected
                        ? "border-[var(--ink)] ring-1 ring-[var(--volt)]"
                        : "border-[var(--line)] opacity-55"
                    )}
                  >
                    <div className="relative aspect-square rounded-[18px] bg-[#F4F2EE] p-3 flex items-center justify-center overflow-hidden">
                      <img
                        src={draft.imageUrl}
                        alt={draft.name}
                        className="w-full h-full object-contain rounded-xl"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setUrlDrafts((prev) =>
                            prev.map((x) =>
                              x.id === draft.id ? { ...x, selected: !x.selected } : x
                            )
                          )
                        }
                        className={cn(
                          "absolute top-2.5 right-2.5 w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer",
                          draft.selected
                            ? "bg-[#111110] border-[#111110] text-[var(--volt)]"
                            : "bg-white border-black/20 text-transparent"
                        )}
                        aria-label="Toggle save"
                      >
                        <Check className="w-4 h-4" strokeWidth={2.5} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setUrlDrafts((prev) => prev.filter((x) => x.id !== draft.id))
                        }
                        className="absolute top-2.5 left-2.5 w-7 h-7 rounded-full bg-white/90 text-[#6f6a63] hover:text-[#b42318] flex items-center justify-center cursor-pointer"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-2">
                      <input
                        value={draft.name}
                        onChange={(e) =>
                          setUrlDrafts((prev) =>
                            prev.map((x) =>
                              x.id === draft.id ? { ...x, name: e.target.value } : x
                            )
                          )
                        }
                        className="w-full h-9 px-3 rounded-xl bg-[var(--bg-studio)] text-[13px] font-medium focus:outline-none"
                      />
                      <div className="flex items-center gap-2 min-w-0">
                        <select
                          value={draft.category}
                          onChange={(e) =>
                            setUrlDrafts((prev) =>
                              prev.map((x) =>
                                x.id === draft.id
                                  ? { ...x, category: e.target.value as Category }
                                  : x
                              )
                            )
                          }
                          className="flex-1 min-w-0 h-8 px-2.5 rounded-xl bg-[var(--bg-studio)] text-[11px] font-mono"
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                        <span className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-xl bg-[var(--bg-studio)] font-mono text-[10px] text-[var(--ink-muted)] shrink-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/15"
                            style={{ backgroundColor: draft.colorHex }}
                          />
                          {draft.primaryColor}
                        </span>
                      </div>
                      {draft.brand && (
                        <p className="font-mono text-[10px] uppercase text-[var(--ink-muted)] px-1">
                          {draft.brand} · {draft.subcategory}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Batch Multi-Photo Extraction */}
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
              Drop up to 15 outfit or garment photos
            </p>
            <p className="text-[12px] text-[var(--ink-muted)]">
              Every layered outfit is automatically split into separate clothing items.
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
            <div className="rounded-[20px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 space-y-2">
              <div className="h-2.5 rounded-full bg-[var(--bg-studio)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--volt)] transition-all"
                  style={{ width: `${(batchProgress.done / batchProgress.total) * 100}%` }}
                />
              </div>
              <p className="text-center font-mono text-[11px] text-[var(--ink-muted)]">
                Extracting outfits {batchProgress.done} / {batchProgress.total}...
              </p>
            </div>
          )}

          {batchQueue.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase text-[var(--ink-muted)]">
                  Extracted {batchQueue.length} pieces
                </span>
                <button
                  type="button"
                  onClick={() => {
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
                        brand: "",
                        size: "M",
                        price: 0,
                        purchaseDate: new Date().toISOString().slice(0, 10),
                        status: "clean",
                        favorite: false,
                        notes: "",
                        collections: ["Core Capsule"],
                      }))
                    );
                    router.push("/wardrobe");
                  }}
                  className="h-10 px-5 rounded-full bg-[var(--volt)] text-[#111110] text-[13px] font-semibold cursor-pointer"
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
                    <div className="w-20 h-20 rounded-xl bg-[#F4F2EE] p-1 shrink-0">
                      <img
                        src={draft.imageUrl}
                        alt={draft.name}
                        className="w-full h-full object-contain rounded-lg"
                      />
                    </div>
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

      {/* Primary: Single Outfit Photo -> Split into Individual Garments */}
      {mode === "extract" && !singleForm && (
        <div className="space-y-6">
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
              if (file) void handleOutfitPhoto(file);
            }}
            className={cn(
              "relative rounded-[30px] border-2 border-dashed overflow-hidden transition-all",
              dragging
                ? "border-[var(--ink)] bg-[var(--volt)]/15"
                : "border-[var(--line-strong)] bg-[var(--bg-surface)]"
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleOutfitPhoto(f);
              }}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleOutfitPhoto(f);
              }}
            />

            {scanning ? (
              <div className="relative h-[320px] flex flex-col items-center justify-center gap-4 bg-[#111110]/90 text-white p-6 overflow-hidden">
                {sourcePhoto && (
                  <img
                    src={sourcePhoto}
                    alt="Scanning outfit"
                    className="absolute inset-0 w-full h-full object-contain opacity-30"
                  />
                )}
                <div className="absolute left-0 right-0 h-[3px] bg-[var(--volt)] shadow-[0_0_24px_6px_rgba(215,242,90,0.85)] animate-scan-laser" />
                <div className="relative z-10 px-5 py-2.5 rounded-full bg-[#111110] border border-white/15 font-mono text-[12px] uppercase flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-[var(--volt)] animate-spin" />
                  <span>{scanStatus}</span>
                </div>
              </div>
            ) : (
              <div className="p-6 sm:p-8 text-center space-y-4">
                <div className="w-16 h-16 mx-auto rounded-full bg-[var(--volt)] flex items-center justify-center">
                  <Sparkles className="w-7 h-7 text-[#111110]" />
                </div>
                <div className="max-w-md mx-auto space-y-1.5">
                  <p className="font-display text-[24px] font-semibold">
                    Drop an outfit or mirror photo
                  </p>
                  <p className="text-[13px] text-[var(--ink-muted)]">
                    Wearing a blazer over a shirt, trousers &amp; sneakers? Klozt extracts each piece separately with accurate colors &amp; tight studio framing.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="h-11 px-5 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-[var(--volt)]" />
                    Take Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-11 px-5 rounded-full bg-[var(--bg-studio)] border border-[var(--line-strong)] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    {extracted.length > 0 ? "Upload Another" : "Choose Photo"}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Review Extracted Individual Garments */}
          <AnimatePresence>
            {extracted.length > 0 && !scanning && (
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-[22px] font-semibold">
                      Detected {extracted.length} Separate{" "}
                      {extracted.length === 1 ? "Piece" : "Pieces"}
                    </h2>
                    <p className="text-[12px] text-[var(--ink-muted)]">
                      {quotaBlocked
                        ? "Each piece was detected. Tap Retry Studio once your free image limit resets."
                        : "Only the newly generated studio photos are saved to your closet."}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={selectedExtracted.length === 0}
                    onClick={handleSaveExtracted}
                    className="h-11 px-6 rounded-full bg-[var(--volt)] text-[#111110] text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 shadow"
                  >
                    <Check className="w-4 h-4" strokeWidth={2.5} />
                    Save Selected ({selectedExtracted.length}) to Closet
                  </button>
                </div>

                {quotaBlocked && (
                  <div className="rounded-[22px] bg-[var(--amber)] border border-[#825216]/20 p-4 flex items-start gap-2.5 text-[13px] text-[var(--amber-ink)]">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Studio photos are paused right now</p>
                      <p className="text-[12px] opacity-85">
                        Your garments are detected and described accurately without saving your original photo. Tap Retry Studio once free image generation is available.
                      </p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {extracted.map((draft) => (
                    <div
                      key={draft.id}
                      className={cn(
                        "rounded-[26px] bg-[var(--bg-surface)] border p-3.5 space-y-3 transition-all",
                        draft.selected
                          ? "border-[var(--ink)] ring-1 ring-[var(--volt)]"
                          : "border-[var(--line)] opacity-55"
                      )}
                    >
                      {/* Bright warm studio paper frame (hides raw photo when studio gen is pending) */}
                      <div className="relative aspect-square rounded-[18px] bg-[#F4F2EE] p-3 flex items-center justify-center overflow-hidden">
                        {draft.studioGenerated ? (
                          <img
                            src={draft.imageUrl}
                            alt={draft.name}
                            className="w-full h-full object-contain rounded-xl"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center text-center gap-2 p-4">
                            <span
                              className="w-12 h-12 rounded-full border-2 border-black/10 shadow-sm"
                              style={{ backgroundColor: draft.colorHex }}
                            />
                            <p className="font-display text-[15px] font-semibold text-[#111110]">
                              {draft.name}
                            </p>
                            <p className="text-[11px] text-[#6f6a63] line-clamp-2 max-w-[200px]">
                              {draft.visualDescription || `${draft.primaryColor} ${draft.fabric} ${draft.subcategory}`}
                            </p>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            setExtracted((prev) =>
                              prev.map((x) =>
                                x.id === draft.id ? { ...x, selected: !x.selected } : x
                              )
                            )
                          }
                          className={cn(
                            "absolute top-2.5 right-2.5 w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer transition-all",
                            draft.selected
                              ? "bg-[#111110] border-[#111110] text-[var(--volt)]"
                              : "bg-white border-black/20 text-transparent"
                          )}
                          aria-label="Toggle save"
                        >
                          <Check className="w-4 h-4" strokeWidth={2.5} />
                        </button>

                        {draft.studioGenerated ? (
                          <span className="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#111110] text-[var(--volt)] font-mono text-[9px] uppercase">
                            Generated Studio
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={cleaningId === draft.id}
                            onClick={() => void handleRetryStudioPiece(draft)}
                            className="absolute bottom-2.5 left-2.5 px-3 py-1 rounded-full bg-[#111110] text-[var(--volt)] text-[10px] font-medium inline-flex items-center gap-1 shadow-sm cursor-pointer disabled:opacity-60"
                          >
                            <Sparkles className="w-3 h-3" />
                            {cleaningId === draft.id ? "Generating..." : "Retry Studio"}
                          </button>
                        )}
                      </div>

                      <div className="space-y-2">
                        <input
                          value={draft.name}
                          onChange={(e) =>
                            setExtracted((prev) =>
                              prev.map((x) =>
                                x.id === draft.id ? { ...x, name: e.target.value } : x
                              )
                            )
                          }
                          className="w-full h-9 px-3 rounded-xl bg-[var(--bg-studio)] text-[13px] font-medium focus:outline-none"
                        />

                        <div className="flex items-center gap-2">
                          <select
                            value={draft.category}
                            onChange={(e) =>
                              setExtracted((prev) =>
                                prev.map((x) =>
                                  x.id === draft.id
                                    ? { ...x, category: e.target.value as Category }
                                    : x
                                )
                              )
                            }
                            className="flex-1 h-8 px-2.5 rounded-xl bg-[var(--bg-studio)] text-[11px] font-mono"
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c.value} value={c.value}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                          <span className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-xl bg-[var(--bg-studio)] font-mono text-[10px] text-[var(--ink-muted)] shrink-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/15"
                              style={{ backgroundColor: draft.colorHex }}
                            />
                            {draft.primaryColor}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Single Manual Form (after Store Link import or fallback) */}
      {mode === "extract" && singleForm && (
        <form onSubmit={handleSubmitSingle} className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <div className="md:col-span-5 space-y-3">
            <div className="relative aspect-square rounded-[28px] bg-[#F4F2EE] border border-[var(--line)] p-4 flex items-center justify-center overflow-hidden">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt="Garment"
                  className="w-full h-full object-contain rounded-xl"
                />
              ) : (
                <div className="text-center p-4 space-y-2">
                  <span
                    className="w-12 h-12 mx-auto rounded-full border border-black/10 block"
                    style={{ backgroundColor: colorHex }}
                  />
                  <p className="text-[12px] text-[#6f6a63]">No preview photo yet</p>
                </div>
              )}
              <button
                type="button"
                disabled={generatingSingleStudio}
                onClick={() => void handleGenerateSingleStudio()}
                className="absolute bottom-3 left-3 h-8 px-3 rounded-full bg-[#111110] text-[var(--volt)] text-[11px] font-medium inline-flex items-center gap-1.5 shadow cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-3 h-3" />
                {generatingSingleStudio ? "Generating..." : "Studio Photo"}
              </button>
            </div>
            {importNote && (
              <div className="rounded-[20px] bg-[var(--amber)] border border-[#825216]/20 p-3 text-[12px] text-[var(--amber-ink)]">
                {importNote}
              </div>
            )}
            {duplicates.length > 0 && (
              <div className="rounded-[20px] bg-[var(--amber)] p-3.5 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[var(--amber-ink)] shrink-0 mt-0.5" />
                <div className="text-[12px] text-[var(--amber-ink)]">
                  <p className="font-semibold">Similar piece already in closet</p>
                  <p className="opacity-85">
                    Matches {duplicates.slice(0, 2).map((d) => d.name).join(", ")}.
                  </p>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => setSingleForm(false)}
              className="w-full h-10 rounded-full bg-[var(--bg-studio)] text-[12px] font-medium cursor-pointer"
            >
              Back to Outfit Extractor
            </button>
          </div>

          <div className="md:col-span-7 rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 sm:p-6 space-y-4">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Piece name"
              className="w-full h-11 px-4 rounded-2xl bg-[var(--bg-studio)] text-[14px]"
            />
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setCategory(c.value)}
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
            <div className="grid grid-cols-2 gap-3 min-w-0">
              <div className="flex items-center gap-2 h-11 px-3 rounded-2xl bg-[var(--bg-studio)] min-w-0">
                <input
                  type="color"
                  value={colorHex}
                  onChange={(e) => setColorHex(e.target.value)}
                  className="w-6 h-6 rounded-full cursor-pointer shrink-0"
                />
                <input
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  placeholder="Color"
                  className="w-full min-w-0 bg-transparent text-[13px] focus:outline-none"
                />
              </div>
              <input
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                placeholder="Subcategory"
                className="h-11 px-3 rounded-2xl bg-[var(--bg-studio)] text-[13px]"
              />
              <input
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Brand"
                className="h-11 px-3 rounded-2xl bg-[var(--bg-studio)] text-[13px]"
              />
              <input
                value={fabric}
                onChange={(e) => setFabric(e.target.value)}
                placeholder="Fabric"
                className="h-11 px-3 rounded-2xl bg-[var(--bg-studio)] text-[13px]"
              />
              <input
                value={size}
                onChange={(e) => setSize(e.target.value)}
                placeholder="Size"
                className="h-11 px-3 rounded-2xl bg-[var(--bg-studio)] text-[13px]"
              />
              <input
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                placeholder="Pattern"
                className="h-11 px-3 rounded-2xl bg-[var(--bg-studio)] text-[13px]"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {availableCollections.map((col) => (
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
                    collections.includes(col)
                      ? "bg-[var(--volt)] text-[#111110]"
                      : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                  )}
                >
                  {col}
                </button>
              ))}
            </div>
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
              {OCCASIONS.slice(0, 5).map((o) => (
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
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes"
              className="w-full h-11 px-4 rounded-2xl bg-[var(--bg-studio)] text-[13px]"
            />
            <button
              type="submit"
              disabled={!imageUrl || !name.trim()}
              className="w-full h-12 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[14px] font-medium cursor-pointer disabled:opacity-40"
            >
              Save to Wardrobe
            </button>
          </div>
        </form>
      )}
    </PageTransition>
  );
}

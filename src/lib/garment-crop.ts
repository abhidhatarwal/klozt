"use client";

import type { Category, Occasion, Season } from "./types";

export interface ExtractedGarmentDraft {
  id: string;
  selected: boolean;
  imageUrl: string;
  cropUrl: string;
  studioGenerated: boolean;
  studioError?: "quota_exceeded" | "no_key" | "failed";
  visualDescription?: string;
  name: string;
  category: Category;
  subcategory: string;
  primaryColor: string;
  colorHex: string;
  pattern: string;
  fabric: string;
  seasons: Season[];
  occasions: Occasion[];
  notes: string;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load image"));
    img.src = src;
  });
}

async function ensureDataUrl(src: string): Promise<string> {
  if (src.startsWith("data:image/")) return src;
  const img = await loadImage(src);
  const MAX = 1400;
  const scale = Math.min(1, MAX / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return src;
  ctx.drawImage(img, 0, 0, w, h);
  return c.toDataURL("image/jpeg", 0.9);
}

/**
 * Crops the detected garment tightly to send as a faithful visual reference
 * to the studio flat-lay generator (never saved if studio generation succeeds).
 */
export async function cropGarmentBox(
  sourceDataUrl: string,
  box2d: [number, number, number, number]
): Promise<string> {
  const img = await loadImage(sourceDataUrl);
  const [ymin, xmin, ymax, xmax] = box2d;

  const rawX = (xmin / 1000) * img.width;
  const rawY = (ymin / 1000) * img.height;
  const rawW = ((xmax - xmin) / 1000) * img.width;
  const rawH = ((ymax - ymin) / 1000) * img.height;

  const padX = rawW * 0.03;
  const padY = rawH * 0.03;
  const sx = Math.max(0, Math.round(rawX - padX));
  const sy = Math.max(0, Math.round(rawY - padY));
  const sw = Math.max(1, Math.min(img.width - sx, Math.round(rawW + padX * 2)));
  const sh = Math.max(1, Math.min(img.height - sy, Math.round(rawH + padY * 2)));

  const OUT = 900;
  const PAD = 56;
  const avail = OUT - PAD * 2;
  const scale = Math.min(avail / sw, avail / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  const dx = (OUT - dw) / 2;
  const dy = (OUT - dh) / 2;

  const canvas = document.createElement("canvas");
  canvas.width = OUT;
  canvas.height = OUT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return sourceDataUrl;

  ctx.fillStyle = "#F4F2EE";
  ctx.fillRect(0, 0, OUT, OUT);
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);

  return canvas.toDataURL("image/jpeg", 0.92);
}

export function readHighResDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.onload = async () => {
      try {
        const img = await loadImage(String(reader.result));
        const MAX = 1600;
        const scale = Math.min(1, MAX / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d");
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL("image/jpeg", 0.9));
      } catch (e) {
        reject(e);
      }
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Generates a brand-new studio flat-lay photo for a single garment reference.
 */
export async function generateStudioPhotoForPiece(piece: {
  referenceUrl: string;
  name: string;
  primaryColor: string;
  subcategory: string;
  visualDescription?: string;
}): Promise<{
  ok: boolean;
  imageUrl?: string;
  reason?: "quota_exceeded" | "no_key" | "failed";
}> {
  let refDataUrl = "";
  if (piece.referenceUrl && piece.referenceUrl.startsWith("data:image/")) {
    refDataUrl = piece.referenceUrl;
  } else if (piece.referenceUrl) {
    try {
      refDataUrl = await ensureDataUrl(piece.referenceUrl);
    } catch {
      refDataUrl = "";
    }
  }
  const res = await fetch("/api/ai/studio-flatlay", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      imageUrl: refDataUrl,
      name: piece.name,
      primaryColor: piece.primaryColor,
      subcategory: piece.subcategory,
      visualDescription: piece.visualDescription || "",
    }),
  });
  if (!res.ok) return { ok: false, reason: "failed" };
  return res.json();
}

/**
 * Full extraction pipeline:
 *   1. Detects EVERY separate clothing item in the photo + detailed visual spec
 *   2. Crops each piece strictly as reference input (zero head/room)
 *   3. Generates a brand-new studio flat-lay image of THAT garment (exact same details)
 */
export async function extractIndividualGarments(
  rawSourceUrl: string,
  onStatus?: (msg: string) => void
): Promise<ExtractedGarmentDraft[]> {
  onStatus?.("Detecting every clothing piece...");
  const sourceDataUrl = await ensureDataUrl(rawSourceUrl);

  const res = await fetch("/api/ai/extract-outfit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imageUrl: sourceDataUrl }),
  });

  if (!res.ok) return [];
  const data = await res.json();
  const detected: {
    name: string;
    category: Category;
    subcategory: string;
    primaryColor: string;
    colorHex: string;
    pattern: string;
    fabric: string;
    visualDescription?: string;
    seasons: Season[];
    occasions: Occasion[];
    notes: string;
    box_2d: [number, number, number, number];
  }[] = Array.isArray(data.items) ? data.items : [];

  if (!detected.length) return [];

  const drafts: ExtractedGarmentDraft[] = [];
  let skipRemainingStudio: "quota_exceeded" | "no_key" | null = null;

  for (let i = 0; i < detected.length; i++) {
    const g = detected[i];
    onStatus?.(`Generating studio photo ${i + 1}/${detected.length}: ${g.name}...`);
    const cropUrl = await cropGarmentBox(sourceDataUrl, g.box_2d);
    let finalUrl = cropUrl;
    let studioGenerated = false;
    let studioError: "quota_exceeded" | "no_key" | "failed" | undefined;

    if (skipRemainingStudio) {
      studioError = skipRemainingStudio;
    } else {
      try {
        const fl = await generateStudioPhotoForPiece({
          referenceUrl: cropUrl,
          name: g.name,
          primaryColor: g.primaryColor,
          subcategory: g.subcategory,
          visualDescription: g.visualDescription,
        });
        if (fl.ok && fl.imageUrl) {
          finalUrl = fl.imageUrl;
          studioGenerated = true;
        } else {
          studioError = fl.reason || "failed";
          if (fl.reason === "quota_exceeded" || fl.reason === "no_key") {
            skipRemainingStudio = fl.reason;
          }
        }
      } catch {
        studioError = "failed";
      }
    }

    drafts.push({
      id: `ext-${Date.now()}-${i}`,
      selected: studioGenerated,
      imageUrl: finalUrl,
      cropUrl,
      studioGenerated,
      studioError,
      visualDescription: g.visualDescription,
      name: g.name,
      category: g.category,
      subcategory: g.subcategory,
      primaryColor: g.primaryColor,
      colorHex: g.colorHex,
      pattern: g.pattern,
      fabric: g.fabric,
      seasons: g.seasons,
      occasions: g.occasions,
      notes: g.notes,
    });
  }

  return drafts;
}

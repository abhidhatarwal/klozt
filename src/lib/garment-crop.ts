"use client";

import type { Category, Occasion, Season } from "./types";

export interface ExtractedGarmentDraft {
  id: string;
  selected: boolean;
  imageUrl: string;
  cropUrl: string;
  studioGenerated: boolean;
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

/**
 * Crops a single garment tightly using Gemini's normalized [ymin, xmin, ymax, xmax]
 * (0..1000) bounding box and frames it cleanly at high resolution (900px) onto a
 * warm studio off-white card canvas (#F4F2EE).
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

  // Small 3% breathing margin around garment edges (clamped to image bounds)
  const padX = rawW * 0.03;
  const padY = rawH * 0.03;
  const sx = Math.max(0, Math.round(rawX - padX));
  const sy = Math.max(0, Math.round(rawY - padY));
  const sw = Math.max(1, Math.min(img.width - sx, Math.round(rawW + padX * 2)));
  const sh = Math.max(1, Math.min(img.height - sy, Math.round(rawH + padY * 2)));

  // High-res 900x900 square canvas matching Myntra / COS studio catalog proportions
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

  // Subtle shadow + crisp rounded framing for real-photo garment crops
  ctx.save();
  const r = 28;
  ctx.beginPath();
  ctx.moveTo(dx + r, dy);
  ctx.arcTo(dx + dw, dy, dx + dw, dy + dh, r);
  ctx.arcTo(dx + dw, dy + dh, dx, dy + dh, r);
  ctx.arcTo(dx, dy + dh, dx, dy, r);
  ctx.arcTo(dx, dy, dx + dw, dy, r);
  ctx.closePath();
  ctx.shadowColor = "rgba(17, 17, 16, 0.12)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = "#F4F2EE";
  ctx.fill();
  ctx.clip();

  ctx.filter = "contrast(1.03) saturate(1.04)";
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  ctx.restore();

  const webp = canvas.toDataURL("image/webp", 0.92);
  return webp.startsWith("data:image/webp")
    ? webp
    : canvas.toDataURL("image/jpeg", 0.92);
}

/**
 * High-resolution image encoder (max 1600px) so cropped individual clothes stay razor-sharp.
 */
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
 * Full pipeline: detects every individual garment in an outfit photo,
 * crops each piece cleanly at high resolution, and tries AI studio flat-lay
 * re-generation automatically if quota is available.
 */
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
    seasons: Season[];
    occasions: Occasion[];
    notes: string;
    box_2d: [number, number, number, number];
  }[] = Array.isArray(data.items) ? data.items : [];

  if (!detected.length) return [];

  const drafts: ExtractedGarmentDraft[] = [];
  let tryFlatLay = true;

  for (let i = 0; i < detected.length; i++) {
    const g = detected[i];
    onStatus?.(`Extracting ${i + 1}/${detected.length}: ${g.name}...`);
    const cropUrl = await cropGarmentBox(sourceDataUrl, g.box_2d);
    let finalUrl = cropUrl;
    let studioGenerated = false;

    // Attempt true Myntra/COS studio flat-lay re-render via Gemini image model
    if (tryFlatLay) {
      try {
        const flRes = await fetch("/api/ai/studio-flatlay", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageUrl: cropUrl,
            name: g.name,
            primaryColor: g.primaryColor,
            subcategory: g.subcategory,
          }),
        });
        if (flRes.ok) {
          const fl = await flRes.json();
          if (fl.ok && fl.imageUrl) {
            finalUrl = fl.imageUrl;
            studioGenerated = true;
          } else if (fl.reason === "unavailable") {
            // Don't waste latency retrying remaining items if quota is hit
            tryFlatLay = false;
          }
        }
      } catch {
        tryFlatLay = false;
      }
    }

    drafts.push({
      id: `ext-${Date.now()}-${i}`,
      selected: true,
      imageUrl: finalUrl,
      cropUrl,
      studioGenerated,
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

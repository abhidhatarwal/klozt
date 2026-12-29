"use client";

/**
 * Real neural background removal + Myntra-style studio auto-framing for Klozt.
 *
 * 1. Uses @imgly/background-removal (isnet_quint8 ONNX neural segmentation in browser)
 *    to cleanly separate shirts, trousers, jackets, shoes & bags from real rooms/beds.
 * 2. Tightly crops around the garment's alpha bounding box.
 * 3. Centers & scales into a 900x900 transparent studio canvas with 10% padding
 *    and a subtle soft floating shadow — crisp in BOTH light & dark mode.
 */

export interface CutoutOptions {
  onStatus?: (message: string) => void;
  addShadow?: boolean;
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

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read cutout blob"));
    reader.readAsDataURL(blob);
  });
}

/**
 * Pre-downscales very large phone photos (e.g. 4000x3000) to max 1024px
 * before running neural segmentation — dramatically faster on mobile.
 */
async function prepareInputBlob(src: File | string): Promise<Blob> {
  const dataUrl =
    typeof src === "string"
      ? src
      : await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result));
          r.onerror = reject;
          r.readAsDataURL(src);
        });

  const img = await loadImage(dataUrl);
  const MAX = 1024;
  const scale = Math.min(1, MAX / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(img, 0, 0, w, h);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not encode input"))),
      "image/jpeg",
      0.92
    );
  });
}

/**
 * Tightly crops transparent pixels around the garment and centers it
 * inside a square 900x900 transparent editorial canvas.
 */
async function frameGarmentCutout(
  cutoutBlob: Blob,
  addShadow = true
): Promise<string> {
  const rawUrl = await blobToDataUrl(cutoutBlob);
  const img = await loadImage(rawUrl);

  const scan = document.createElement("canvas");
  scan.width = img.width;
  scan.height = img.height;
  const sctx = scan.getContext("2d");
  if (!sctx) return rawUrl;

  sctx.drawImage(img, 0, 0);
  const { data, width, height } = sctx.getImageData(0, 0, img.width, img.height);

  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let found = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = data[(y * width + x) * 4 + 3];
      if (a > 24) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        found++;
      }
    }
  }

  // Fallback if segmentation returned empty mask
  if (found < 200 || maxX <= minX || maxY <= minY) {
    return rawUrl;
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;

  const OUT = 900;
  const PAD = Math.round(OUT * 0.1); // 10% breathing room like Myntra/COS studio shots
  const avail = OUT - PAD * 2;
  const scale = Math.min(avail / cropW, avail / cropH);
  const drawW = cropW * scale;
  const drawH = cropH * scale;
  const dx = (OUT - drawW) / 2;
  const dy = (OUT - drawH) / 2;

  const out = document.createElement("canvas");
  out.width = OUT;
  out.height = OUT;
  const octx = out.getContext("2d");
  if (!octx) return rawUrl;

  octx.clearRect(0, 0, OUT, OUT);
  if (addShadow) {
    octx.shadowColor = "rgba(17, 17, 16, 0.14)";
    octx.shadowBlur = 24;
    octx.shadowOffsetX = 0;
    octx.shadowOffsetY = 12;
  }
  octx.drawImage(img, minX, minY, cropW, cropH, dx, dy, drawW, drawH);

  // Prefer WebP with alpha (tiny file size, razor-sharp edges); fallback to PNG
  const webp = out.toDataURL("image/webp", 0.9);
  if (webp.startsWith("data:image/webp")) return webp;
  return out.toDataURL("image/png");
}

/**
 * Automatically removes background using neural segmentation and frames the
 * isolated garment on a crisp transparent studio square.
 */
export async function createStudioCutout(
  src: File | string,
  options: CutoutOptions = {}
): Promise<string> {
  const { onStatus, addShadow = true } = options;
  onStatus?.("Preparing photo...");

  const inputBlob = await prepareInputBlob(src);
  onStatus?.("Removing background...");

  const { removeBackground } = await import("@imgly/background-removal");

  const cutoutBlob = await removeBackground(inputBlob, {
    model: "isnet_quint8",
    output: { format: "image/png", quality: 0.92 },
    progress: (key: string, current: number, total: number) => {
      if (total > 0 && key.includes("fetch")) {
        const pct = Math.min(100, Math.round((current / total) * 100));
        onStatus?.(`Loading studio cutout (${pct}%)...`);
      } else if (key.includes("compute")) {
        onStatus?.("Cutting out garment...");
      }
    },
  });

  onStatus?.("Framing studio shot...");
  return frameGarmentCutout(cutoutBlob, addShadow);
}

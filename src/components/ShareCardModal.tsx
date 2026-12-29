"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, Share2, X } from "lucide-react";
import type { WardrobeItem } from "@/lib/types";
import { springSnappy } from "./MotionPrimitives";

interface ShareCardModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  items: WardrobeItem[];
  score?: number;
  reasoning?: string;
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function ShareCardModal({
  open,
  onClose,
  title,
  subtitle = "FIT OF THE DAY",
  items,
  score,
  reasoning,
}: ShareCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dataUrl, setDataUrl] = useState<string>("");
  const [rendering, setRendering] = useState(false);

  const renderCard = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setRendering(true);
    const W = 1080;
    const H = 1920;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Archival warm paper backdrop
    ctx.fillStyle = "#F7F5F2";
    ctx.fillRect(0, 0, W, H);

    // Subtle top border bar
    ctx.fillStyle = "#111110";
    ctx.fillRect(0, 0, W, 14);

    // Brand mark
    ctx.fillStyle = "#111110";
    ctx.font = "700 58px sans-serif";
    ctx.fillText("Klozt", 72, 132);
    const kw = ctx.measureText("Klozt").width;
    ctx.fillStyle = "#2544FF";
    ctx.fillText(".", 72 + kw, 132);

    // Subtitle badge
    ctx.fillStyle = "#D7F25A";
    roundRect(ctx, 72, 178, 300, 52, 26);
    ctx.fill();
    ctx.fillStyle = "#111110";
    ctx.font = "600 22px monospace";
    ctx.fillText(subtitle.toUpperCase().slice(0, 18), 102, 212);

    if (score) {
      ctx.fillStyle = "#111110";
      ctx.font = "500 24px monospace";
      ctx.fillText(`${score}% MATCH`, W - 240, 212);
    }

    // Look Title
    ctx.fillStyle = "#111110";
    ctx.font = "700 72px sans-serif";
    ctx.fillText(title.slice(0, 24), 72, 336);

    // Editorial Collage Box
    const boxX = 72;
    const boxY = 390;
    const boxW = W - 144;
    const boxH = 980;
    ctx.fillStyle = "#EFECE6";
    roundRect(ctx, boxX, boxY, boxW, boxH, 48);
    ctx.fill();

    const shown = items.slice(0, 5);
    const pad = 28;
    const gap = 22;

    const slots: { x: number; y: number; w: number; h: number }[] = [];
    if (shown.length <= 2) {
      const cw = (boxW - pad * 2 - gap) / 2;
      for (let i = 0; i < shown.length; i++) {
        slots.push({ x: boxX + pad + i * (cw + gap), y: boxY + pad, w: cw, h: boxH - pad * 2 });
      }
    } else if (shown.length === 3) {
      const cw = (boxW - pad * 2 - gap) / 2;
      const ch = (boxH - pad * 2 - gap) / 2;
      slots.push({ x: boxX + pad, y: boxY + pad, w: cw, h: boxH - pad * 2 });
      slots.push({ x: boxX + pad + cw + gap, y: boxY + pad, w: cw, h: ch });
      slots.push({ x: boxX + pad + cw + gap, y: boxY + pad + ch + gap, w: cw, h: ch });
    } else if (shown.length === 4) {
      const cw = (boxW - pad * 2 - gap) / 2;
      const ch = (boxH - pad * 2 - gap) / 2;
      slots.push({ x: boxX + pad, y: boxY + pad, w: cw, h: ch });
      slots.push({ x: boxX + pad + cw + gap, y: boxY + pad, w: cw, h: ch });
      slots.push({ x: boxX + pad, y: boxY + pad + ch + gap, w: cw, h: ch });
      slots.push({ x: boxX + pad + cw + gap, y: boxY + pad + ch + gap, w: cw, h: ch });
    } else {
      const topW = (boxW - pad * 2 - gap) / 2;
      const botW = (boxW - pad * 2 - gap * 2) / 3;
      const topH = (boxH - pad * 2 - gap) * 0.56;
      const botH = (boxH - pad * 2 - gap) * 0.44;
      slots.push({ x: boxX + pad, y: boxY + pad, w: topW, h: topH });
      slots.push({ x: boxX + pad + topW + gap, y: boxY + pad, w: topW, h: topH });
      slots.push({ x: boxX + pad, y: boxY + pad + topH + gap, w: botW, h: botH });
      slots.push({ x: boxX + pad + botW + gap, y: boxY + pad + topH + gap, w: botW, h: botH });
      slots.push({ x: boxX + pad + (botW + gap) * 2, y: boxY + pad + topH + gap, w: botW, h: botH });
    }

    for (let i = 0; i < shown.length; i++) {
      const slot = slots[i];
      const item = shown[i];
      ctx.save();
      roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 30);
      ctx.clip();
      ctx.fillStyle = "#F3F1EC";
      ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
      try {
        const img = await loadImg(item.imageUrl);
        const padIn = 22;
        const ratio = Math.min(
          (slot.w - padIn * 2) / img.width,
          (slot.h - padIn * 2) / img.height
        );
        const dw = img.width * ratio;
        const dh = img.height * ratio;
        ctx.drawImage(
          img,
          slot.x + (slot.w - dw) / 2,
          slot.y + (slot.h - dh) / 2,
          dw,
          dh
        );
      } catch {
        // Skip broken image gracefully
      }
      ctx.restore();
    }

    // Color swatch strip
    ctx.fillStyle = "#6F6A63";
    ctx.font = "500 22px monospace";
    ctx.fillText("COLOR PALETTE", 72, 1455);
    shown.forEach((it, idx) => {
      ctx.fillStyle = it.colorHex;
      ctx.beginPath();
      ctx.arc(340 + idx * 54, 1446, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(17,17,16,0.12)";
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Item tags list
    ctx.fillStyle = "#111110";
    ctx.font = "500 28px sans-serif";
    const names = shown.map((i) => `${i.brand || i.subcategory} · ${i.name}`).slice(0, 4);
    names.forEach((line, idx) => {
      ctx.fillText(line.slice(0, 48), 72, 1540 + idx * 46);
    });

    if (reasoning) {
      ctx.fillStyle = "#6F6A63";
      ctx.font = "400 26px sans-serif";
      ctx.fillText(reasoning.slice(0, 62), 72, 1775);
    }

    // Footer
    ctx.fillStyle = "#9A948C";
    ctx.font = "500 22px monospace";
    ctx.fillText("STYLED WITH KLOZT.ONLINE", 72, 1850);
    ctx.fillText(
      new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }).toUpperCase(),
      W - 280,
      1850
    );

    setDataUrl(canvas.toDataURL("image/png"));
    setRendering(false);
  }, [items, reasoning, score, subtitle, title]);

  useEffect(() => {
    if (open) void renderCard();
  }, [open, renderCard]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `klozt-${title.toLowerCase().replace(/\s+/g, "-")}.png`;
    a.click();
  };

  const handleShare = async () => {
    if (!dataUrl) return;
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], "klozt-fit.png", { type: "image/png" });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${title} | Klozt` });
        return;
      }
    } catch {
      // Fallback to download
    }
    handleDownload();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={springSnappy}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[30px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                9:16 Story Card
              </span>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-[var(--bg-studio)] flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="aspect-[9/16] max-h-[60vh] mx-auto rounded-[22px] overflow-hidden bg-[var(--bg-studio)] border border-[var(--line)] flex items-center justify-center">
              <canvas ref={canvasRef} className="hidden" />
              {dataUrl ? (
                <img
                  src={dataUrl}
                  alt="Shareable fit card"
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                  {rendering ? "Rendering card..." : "Preparing..."}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownload}
                className="h-11 rounded-full bg-[var(--bg-studio)] text-[var(--ink)] text-[13px] font-medium flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Save PNG
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="h-11 rounded-full bg-[var(--ink)] text-white text-[13px] font-medium flex items-center justify-center gap-2 cursor-pointer"
              >
                <Share2 className="w-4 h-4 text-[var(--volt)]" />
                Share Story
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, clientKey } from "@/lib/rate-limit";
import { callGeminiInteraction, extractJsonObject } from "@/lib/gemini";
import type { Category, Occasion, Season } from "@/lib/types";

export interface DetectedGarment {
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
  box_2d: [number, number, number, number]; // [ymin, xmin, ymax, xmax] normalized 0..1000
}

const VALID_CATEGORIES = new Set<Category>([
  "top",
  "bottom",
  "outerwear",
  "shoes",
  "accessory",
  "dress",
]);

function normalizeBox(raw: unknown): [number, number, number, number] | null {
  if (!Array.isArray(raw) || raw.length !== 4) return null;
  const nums = raw.map((n) => Math.max(0, Math.min(1000, Number(n))));
  if (nums.some((n) => Number.isNaN(n))) return null;
  const [ymin, xmin, ymax, xmax] = nums;
  if (ymax - ymin < 40 || xmax - xmin < 40) return null;
  return [ymin, xmin, ymax, xmax];
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`extract:${clientKey(req.headers)}`, 25, 60_000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Too many requests — try again shortly." }, { status: 429 });
  }

  const body = await req.json().catch(() => ({}));
  const imageUrl: string = body.imageUrl || "";
  if (!imageUrl.startsWith("data:image/")) {
    return NextResponse.json({ error: "Image data required." }, { status: 400 });
  }

  const prompt = `You are a precision fashion catalog detector. Look at this photo (it may be a person wearing a layered outfit, a mirror selfie, or a clothing photo).
Identify EVERY distinct individual clothing item, footwear, or fashion accessory worn or shown — DO NOT include the person's head/face, phone, or room background!
If it is a layered outfit (e.g., blazer over a shirt with trousers and sneakers, OR a kurta over pajama with sandals), list EACH garment SEPARATELY as its own item!
For each item, provide an accurate tight bounding box "box_2d": [ymin, xmin, ymax, xmax] normalized from 0 to 1000 covering ONLY that garment (never include the person's face above the collar!).

Return ONLY strict raw JSON with NO markdown fences:
{
  "isPersonPhoto": true,
  "items": [
    {
      "name": "accurate concise name e.g. Black Tailored Blazer",
      "category": "top" | "bottom" | "outerwear" | "shoes" | "accessory" | "dress",
      "subcategory": "e.g. Blazer, Button-Down Shirt, Kurta, Chinos, Jeans, Sneakers, Sandals, Watch",
      "primaryColor": "2 words max matching the ACTUAL garment color (not the wall!)",
      "colorHex": "#RRGGBB matching the actual garment color",
      "pattern": "Solid | Plaid | Striped | Embroidered | Printed | Washed | Textured",
      "fabric": "best guess e.g. Cotton, Linen, Wool Blend, Denim, Leather",
      "seasons": ["spring"|"summer"|"autumn"|"winter"|"all"],
      "occasions": ["casual"|"work"|"street"|"date"|"party"|"gym"|"formal"],
      "notes": "1 crisp styling note",
      "box_2d": [ymin, xmin, ymax, xmax]
    }
  ]
}`;

  const gemini = await callGeminiInteraction({ prompt, imageDataUrl: imageUrl });
  if (!gemini) {
    return NextResponse.json({ items: [], engine: "fallback" });
  }

  const parsed = extractJsonObject(gemini.text) as {
    isPersonPhoto?: boolean;
    items?: Record<string, unknown>[];
  } | null;

  const rawItems = Array.isArray(parsed?.items) ? parsed.items : [];
  const items: DetectedGarment[] = rawItems
    .map((it) => {
      const box = normalizeBox(it.box_2d);
      if (!box) return null;
      const cat = String(it.category || "top") as Category;
      return {
        name: String(it.name || "Clothing Piece").slice(0, 60),
        category: VALID_CATEGORIES.has(cat) ? cat : "top",
        subcategory: String(it.subcategory || "Item").slice(0, 40),
        primaryColor: String(it.primaryColor || "Neutral").slice(0, 30),
        colorHex: /^#[0-9a-fA-F]{6}$/.test(String(it.colorHex || ""))
          ? String(it.colorHex)
          : "#8A857D",
        pattern: String(it.pattern || "Solid"),
        fabric: String(it.fabric || "Cotton"),
        seasons: Array.isArray(it.seasons) && it.seasons.length ? (it.seasons as Season[]) : ["all"],
        occasions: Array.isArray(it.occasions) && it.occasions.length ? (it.occasions as Occasion[]) : ["casual"],
        notes: String(it.notes || "").slice(0, 140),
        box_2d: box,
      };
    })
    .filter((x): x is DetectedGarment => Boolean(x))
    .slice(0, 8);

  return NextResponse.json({
    isPersonPhoto: Boolean(parsed?.isPersonPhoto),
    items,
    engine: "ai",
    model: gemini.model,
  });
}

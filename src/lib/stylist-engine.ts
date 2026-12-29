import type {
  Occasion,
  Season,
  SuggestedOutfit,
  Vibe,
  WardrobeItem,
} from "./types";
import { getSeasonFromTemp } from "./utils";

function hexLuminance(hex: string): number {
  const c = hex.replace("#", "");
  if (c.length !== 6) return 128;
  const n = parseInt(c, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function isNeutral(name: string, hex: string): boolean {
  const lower = name.toLowerCase();
  if (
    /black|white|cream|ecru|grey|gray|charcoal|beige|sand|tan|brown|espresso|silver|slate/.test(
      lower
    )
  ) {
    return true;
  }
  const c = hex.replace("#", "");
  if (c.length !== 6) return true;
  const n = parseInt(c, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return Math.max(r, g, b) - Math.min(r, g, b) < 28;
}

function scoreColorPair(a: WardrobeItem, b: WardrobeItem): number {
  const aNeu = isNeutral(a.primaryColor, a.colorHex);
  const bNeu = isNeutral(b.primaryColor, b.colorHex);
  const lumDiff = Math.abs(hexLuminance(a.colorHex) - hexLuminance(b.colorHex));
  if (aNeu && bNeu) return lumDiff > 55 ? 16 : 12; // tonal vs crisp contrast
  if (aNeu || bNeu) return 15; // one neutral + one accent color
  return 9;
}

const LOOK_NAMES: Record<Occasion, string[]> = {
  casual: ["Sunday Studio", "Clean Coffee Run", "Soft Minimal Edit", "Daylight Capsule"],
  street: ["Downtown Drift", "Off-Duty Volume", "Block Rotation", "Concrete Minimal"],
  work: ["Desk to Dinner", "Sharp Casual", "Creative Office", "Studio Uniform"],
  date: ["Low-Light Edit", "Candlelit Minimal", "Quiet Evening", "After-Six Silhouette"],
  party: ["Late Night Rotate", "After-Hours Mix", "Club Minimal", "Neon Neutral"],
  formal: ["Tailored Sharp", "Monochrome Modern", "Gallery Ready", "Evening Poise"],
  gym: ["Active Ease", "Post-Run Layer", "Rest Day Set", "Motion Core"],
};

const TIPS: Record<Vibe, string[]> = {
  minimal: [
    "Keep accessories monochrome and tuck the front hem slightly to lengthen proportions.",
    "Let texture carry the look — matte nylon or wool next to crisp cotton adds instant depth.",
  ],
  baggy: [
    "Cuff or let the hem pool slightly over chunky sneakers for that relaxed editorial drape.",
    "Balance the wider leg with a slightly boxy or cropped upper layer.",
  ],
  "quiet-luxury": [
    "Stick to tonal cohesion and brushed silver/black leather accents for an understated finish.",
    "Skip loud graphics — clean seams and fabric weight do all the talking here.",
  ],
  street: [
    "Wear the crossbody high across the chest to lock in the silhouette.",
    "Play light-on-dark contrast between the top layer and bottom for sharp energy.",
  ],
  layered: [
    "Leave the outer jacket unzipped so the inner neutral tee breaks up the frame cleanly.",
    "Roll the sleeves half an inch to show the base layer edge.",
  ],
  bold: [
    "Anchor statement proportions with clean black or cream footwear.",
    "One hero piece takes center stage while the rest stay tonal and quiet.",
  ],
};

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface GenerateOptions {
  items: WardrobeItem[];
  occasion: Occasion;
  vibe: Vibe;
  tempC: number;
  isRainy?: boolean;
  mustIncludeId?: string | null;
  prompt?: string;
  count?: number;
  seed?: number;
}

export function generateSmartOutfits(opts: GenerateOptions): SuggestedOutfit[] {
  const {
    items,
    occasion,
    vibe,
    tempC,
    isRainy = false,
    mustIncludeId,
    prompt = "",
    count = 3,
    seed = Date.now(),
  } = opts;

  const season = getSeasonFromTemp(tempC);
  const rand = seededRandom(seed);
  const lowerPrompt = prompt.toLowerCase();

  // Prefer clean items; fall back to all items if closet is small or mostly in laundry
  const cleanPool = items.filter((i) => i.status === "clean");
  const pool = cleanPool.length >= 3 ? cleanPool : items;

  const mustInclude = mustIncludeId
    ? items.find((i) => i.id === mustIncludeId) ?? null
    : null;

  const byCat = (cat: WardrobeItem["category"]) =>
    pool.filter((i) => i.category === cat);

  const tops = byCat("top");
  const bottoms = byCat("bottom");
  const dresses = byCat("dress");
  const outerwear = byCat("outerwear");
  const shoes = byCat("shoes");
  const accessories = byCat("accessory");

  const needLayer = tempC <= 21 || isRainy || vibe === "layered" || /layer|jacket|cold|rain|hoodie/.test(lowerPrompt);

  function pickScore(item: WardrobeItem): number {
    let s = 10 + rand() * 8;
    if (item.occasions.includes(occasion)) s += 16;
    if (item.seasons.includes(season) || item.seasons.includes("all")) s += 10;
    if (item.favorite) s += 5;
    if (item.status === "clean") s += 8;
    if (lowerPrompt) {
      const hay = `${item.name} ${item.subcategory} ${item.primaryColor} ${item.fabric} ${item.notes}`.toLowerCase();
      for (const word of lowerPrompt.split(/\s+/)) {
        if (word.length > 2 && hay.includes(word)) s += 12;
      }
      if (/comfy|cozy|chill/.test(lowerPrompt) && /hoodie|tee|cargo|sneaker|jean/.test(hay)) s += 10;
      if (/sharp|clean|smart|dinner|elevated/.test(lowerPrompt) && /trouser|loafer|bomber|wool/.test(hay)) s += 12;
    }
    return s;
  }

  function rank(list: WardrobeItem[]): WardrobeItem[] {
    return [...list].sort((a, b) => pickScore(b) - pickScore(a));
  }

  const results: SuggestedOutfit[] = [];
  const usedSignatures = new Set<string>();

  for (let attempt = 0; attempt < count * 8 && results.length < count; attempt++) {
    const chosen: WardrobeItem[] = [];
    const pickFrom = (list: WardrobeItem[], preferIndex = attempt) => {
      if (!list.length) return null;
      const ranked = rank(list);
      const idx = (preferIndex + Math.floor(rand() * Math.min(2, ranked.length))) % ranked.length;
      return ranked[idx];
    };

    const top =
      mustInclude?.category === "top" ? mustInclude : pickFrom(tops, attempt);
    const bottom =
      mustInclude?.category === "bottom"
        ? mustInclude
        : pickFrom(bottoms, attempt + (attempt % 2));
    const dress =
      mustInclude?.category === "dress"
        ? mustInclude
        : !top || !bottom
          ? pickFrom(dresses, attempt)
          : null;

    if (dress && (mustInclude?.category === "dress" || !top || !bottom)) {
      chosen.push(dress);
    } else {
      if (top) chosen.push(top);
      if (bottom) chosen.push(bottom);
    }

    const layer =
      mustInclude?.category === "outerwear"
        ? mustInclude
        : needLayer || attempt === 0 || rand() > 0.45
          ? pickFrom(outerwear, attempt)
          : null;
    if (layer && !chosen.some((c) => c.id === layer.id)) chosen.push(layer);

    const shoe =
      mustInclude?.category === "shoes"
        ? mustInclude
        : pickFrom(shoes, attempt);
    if (shoe && !chosen.some((c) => c.id === shoe.id)) chosen.push(shoe);

    const acc =
      mustInclude?.category === "accessory"
        ? mustInclude
        : accessories.length && (rand() > 0.25 || attempt < 2)
          ? pickFrom(accessories, attempt)
          : null;
    if (acc && !chosen.some((c) => c.id === acc.id)) chosen.push(acc);

    if (chosen.length < 2) continue;

    const sig = chosen
      .map((i) => i.id)
      .sort()
      .join("|");
    if (usedSignatures.has(sig)) continue;
    usedSignatures.add(sig);

    let harmony = 64;
    if (top && bottom) harmony += scoreColorPair(top, bottom);
    if (layer && top) harmony += Math.round(scoreColorPair(layer, top) * 0.6);
    if (shoe && bottom) harmony += Math.round(scoreColorPair(shoe, bottom) * 0.5);
    if (chosen.every((i) => i.occasions.includes(occasion))) harmony += 6;
    const score = Math.min(99, Math.max(82, harmony));

    const names = LOOK_NAMES[occasion];
    const name = names[(results.length + attempt) % names.length];

    const reasonParts: string[] = [];
    if (top && bottom) {
      reasonParts.push(
        `${top.primaryColor} ${top.subcategory.toLowerCase()} balances the ${bottom.primaryColor.toLowerCase()} ${bottom.subcategory.toLowerCase()}`
      );
    }
    if (layer) {
      reasonParts.push(
        `topped with the ${layer.name.toLowerCase()} for ${Math.round(tempC)}°C${isRainy ? " rainy" : ""} weather`
      );
    }
    if (shoe) {
      reasonParts.push(
        `grounded by ${shoe.primaryColor.toLowerCase()} ${shoe.subcategory.toLowerCase()}`
      );
    }
    if (prompt.trim()) {
      reasonParts.push(`tuned for "${prompt.trim()}"`);
    }

    const tips = TIPS[vibe];
    results.push({
      name,
      itemIds: chosen.map((c) => c.id),
      occasion,
      vibe,
      season,
      reasoning:
        reasonParts.length > 0
          ? `${reasonParts.join(", ")}.`
          : "Balanced neutral pairing built from your clean rotation.",
      stylingTip: tips[results.length % tips.length],
      score,
      engine: "smart-local",
    });
  }

  return results.sort((a, b) => b.score - a.score);
}

export interface GapInsight {
  title: string;
  reason: string;
  impact: string;
}

export function analyzeWardrobeGaps(items: WardrobeItem[]): GapInsight[] {
  const insights: GapInsight[] = [];
  const counts = items.reduce<Record<string, number>>((acc, item) => {
    acc[item.category] = (acc[item.category] ?? 0) + 1;
    return acc;
  }, {});

  const hasColor = (regex: RegExp) =>
    items.some((i) => regex.test(i.primaryColor.toLowerCase()));

  if ((counts.top ?? 0) <= 3) {
    insights.push({
      title: "Add 1–2 crisp layering tops",
      reason: `You have ${counts.top ?? 0} tops supporting ${counts.bottom ?? 0} bottoms — adding a boxy white shirt or navy knit sweater multiplies daily combos.`,
      impact: "+8 outfit combos",
    });
  }
  if ((counts.outerwear ?? 0) < 2) {
    insights.push({
      title: "Second lightweight jacket",
      reason: "A dark leather blouson or unstructured overshirt gives your evening looks a sharper contrast to casual outerwear.",
      impact: "+6 evening looks",
    });
  }
  if (!hasColor(/navy|cobalt|blue/) || !hasColor(/burgundy|rust|rose|green|olive/)) {
    insights.push({
      title: "Subtle accent knit or cap",
      reason: "Your closet leans heavily on refined neutrals. One deep burgundy, cobalt, or forest accent unlocks instant visual focus.",
      impact: "Higher variety",
    });
  }
  if ((counts.accessory ?? 0) < 2) {
    insights.push({
      title: "Sunglasses or minimal silver jewelry",
      reason: "Micro accessories shift a repeat basic outfit from 7/10 to 9.5/10 without buying more clothes.",
      impact: "Instant polish",
    });
  }
  if (!insights.length) {
    insights.push({
      title: "Capsule well balanced",
      reason: "Every core category is covered with versatile neutral anchors. Focus on wearing least-used items first.",
      impact: "Low cost/wear",
    });
  }
  return insights.slice(0, 3);
}

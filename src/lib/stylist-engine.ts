import type {
  Occasion,
  Season,
  StyleFeedback,
  SuggestedOutfit,
  Vibe,
  WardrobeItem,
} from "./types";
import { getSeasonFromTemp } from "./utils";

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return [180, 180, 180];
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function hexLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

export function colorDistance(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

export function isNeutralColor(name: string, hex: string): boolean {
  const lower = name.toLowerCase();
  if (
    /black|white|cream|ecru|grey|gray|charcoal|beige|sand|tan|brown|espresso|silver|slate/.test(
      lower
    )
  ) {
    return true;
  }
  const [r, g, b] = hexToRgb(hex);
  return Math.max(r, g, b) - Math.min(r, g, b) < 28;
}

export function scoreColorPair(
  a: { primaryColor: string; colorHex: string },
  b: { primaryColor: string; colorHex: string }
): number {
  const aNeu = isNeutralColor(a.primaryColor, a.colorHex);
  const bNeu = isNeutralColor(b.primaryColor, b.colorHex);
  const lumDiff = Math.abs(hexLuminance(a.colorHex) - hexLuminance(b.colorHex));
  if (aNeu && bNeu) return lumDiff > 55 ? 16 : 12;
  if (aNeu || bNeu) return 15;
  return 9;
}

export function findPotentialDuplicates(
  items: WardrobeItem[],
  category: WardrobeItem["category"],
  colorHex: string,
  subcategory?: string
): WardrobeItem[] {
  return items.filter((it) => {
    if (it.archived) return false;
    if (it.category !== category) return false;
    const dist = colorDistance(it.colorHex, colorHex);
    const sameSub =
      subcategory &&
      it.subcategory.toLowerCase() === subcategory.toLowerCase();
    return dist < 48 || (sameSub && dist < 72);
  });
}

export function evaluateShoppingItem(
  candidate: {
    category: WardrobeItem["category"];
    primaryColor: string;
    colorHex: string;
    subcategory: string;
  },
  items: WardrobeItem[]
) {
  const active = items.filter((i) => !i.archived);
  const duplicates = findPotentialDuplicates(
    active,
    candidate.category,
    candidate.colorHex,
    candidate.subcategory
  );

  // Find best complementary items from OTHER categories
  const complementary = active
    .filter((i) => i.category !== candidate.category)
    .map((i) => ({
      item: i,
      s: scoreColorPair(candidate, i),
    }))
    .sort((a, b) => b.s - a.s);

  const avgHarmony = complementary.length
    ? complementary.slice(0, 6).reduce((acc, x) => acc + x.s, 0) /
      Math.min(6, complementary.length)
    : 12;

  const duplicatePenalty = duplicates.length * 14;
  const score = Math.max(
    32,
    Math.min(98, Math.round((avgHarmony / 16) * 92 + 6 - duplicatePenalty))
  );

  const verdict =
    duplicates.length >= 2
      ? "Strong Duplicate — probably skip unless upgrading quality."
      : duplicates.length === 1
        ? "Similar piece already owned — worth it only if the fit/fabric is better."
        : score >= 82
          ? "High-impact gap filler — blends effortlessly with your closet."
          : "Works as an accent piece — style with your neutral anchors.";

  return {
    score,
    duplicates,
    matchingItems: complementary.slice(0, 6).map((x) => x.item),
    verdict,
  };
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
  feedback?: StyleFeedback[];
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
    feedback = [],
  } = opts;

  const activeItems = items.filter((i) => !i.archived && !i.lentTo);
  const season = getSeasonFromTemp(tempC);
  const rand = seededRandom(seed);
  const lowerPrompt = prompt.toLowerCase();

  const cleanPool = activeItems.filter((i) => i.status === "clean");
  const pool = cleanPool.length >= 3 ? cleanPool : activeItems;

  const mustInclude = mustIncludeId
    ? items.find((i) => i.id === mustIncludeId) ?? null
    : null;

  // Build affinity map from user thumbs up/down feedback
  const affinity = new Map<string, number>();
  for (const fb of feedback) {
    const delta = fb.sentiment === "up" ? 6 : -5;
    for (const id of fb.itemIds) {
      affinity.set(id, (affinity.get(id) ?? 0) + delta);
    }
  }

  const byCat = (cat: WardrobeItem["category"]) =>
    pool.filter((i) => i.category === cat);

  const tops = byCat("top");
  const bottoms = byCat("bottom");
  const dresses = byCat("dress");
  const outerwear = byCat("outerwear");
  const shoes = byCat("shoes");
  const accessories = byCat("accessory");

  const needLayer =
    tempC <= 21 ||
    isRainy ||
    vibe === "layered" ||
    /layer|jacket|cold|rain|hoodie|warm/.test(lowerPrompt);

  function pickScore(item: WardrobeItem): number {
    let s = 10 + rand() * 8 + (affinity.get(item.id) ?? 0);
    if (item.occasions.includes(occasion)) s += 16;
    if (item.seasons.includes(season) || item.seasons.includes("all")) s += 10;
    if (item.favorite) s += 5;
    if (item.status === "clean") s += 8;
    if (lowerPrompt) {
      const hay =
        `${item.name} ${item.subcategory} ${item.primaryColor} ${item.fabric} ${item.notes}`.toLowerCase();
      for (const word of lowerPrompt.split(/\s+/)) {
        if (word.length > 2 && hay.includes(word)) s += 12;
      }
      if (
        /comfy|cozy|chill/.test(lowerPrompt) &&
        /hoodie|tee|cargo|sneaker|jean/.test(hay)
      )
        s += 10;
      if (
        /sharp|clean|smart|dinner|elevated/.test(lowerPrompt) &&
        /trouser|loafer|bomber|wool/.test(hay)
      )
        s += 12;
      if (/dark|black|moody/.test(lowerPrompt) && /black|charcoal|espresso/.test(hay))
        s += 14;
      if (/light|bright|cream/.test(lowerPrompt) && /cream|white|ecru|sand/.test(hay))
        s += 14;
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
      const idx =
        (preferIndex + Math.floor(rand() * Math.min(2, ranked.length))) %
        ranked.length;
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
  const active = items.filter((i) => !i.archived);
  const insights: GapInsight[] = [];
  const counts = active.reduce<Record<string, number>>((acc, item) => {
    acc[item.category] = (acc[item.category] ?? 0) + 1;
    return acc;
  }, {});

  const hasColor = (regex: RegExp) =>
    active.some((i) => regex.test(i.primaryColor.toLowerCase()));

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
      reason:
        "A dark leather blouson or unstructured overshirt gives your evening looks a sharper contrast to casual outerwear.",
      impact: "+6 evening looks",
    });
  }
  if (
    !hasColor(/navy|cobalt|blue/) ||
    !hasColor(/burgundy|rust|rose|green|olive/)
  ) {
    insights.push({
      title: "Subtle accent knit or cap",
      reason:
        "Your closet leans heavily on refined neutrals. One deep burgundy, cobalt, or forest accent unlocks instant visual focus.",
      impact: "Higher variety",
    });
  }
  if ((counts.accessory ?? 0) < 2) {
    insights.push({
      title: "Sunglasses or minimal silver jewelry",
      reason:
        "Micro accessories shift a repeat basic outfit from 7/10 to 9.5/10 without buying more clothes.",
      impact: "Instant polish",
    });
  }
  if (!insights.length) {
    insights.push({
      title: "Capsule well balanced",
      reason:
        "Every core category is covered with versatile neutral anchors. Focus on wearing least-used items first.",
      impact: "Low cost/wear",
    });
  }
  return insights.slice(0, 3);
}

/**
 * Generates a minimal capsule packing list from the user's wardrobe for a trip.
 */
export function generatePackingList(
  items: WardrobeItem[],
  days: number,
  tempC: number,
  isRainy: boolean
): string[] {
  const pool = items.filter((i) => !i.archived && !i.lentTo);
  const season = getSeasonFromTemp(tempC);
  const byCat = (cat: WardrobeItem["category"]) =>
    pool
      .filter((i) => i.category === cat)
      .sort((a, b) => {
        const aScore =
          (a.seasons.includes(season) || a.seasons.includes("all") ? 5 : 0) +
          (a.favorite ? 3 : 0) +
          (a.status === "clean" ? 4 : 0);
        const bScore =
          (b.seasons.includes(season) || b.seasons.includes("all") ? 5 : 0) +
          (b.favorite ? 3 : 0) +
          (b.status === "clean" ? 4 : 0);
        return bScore - aScore;
      });

  const topsCount = Math.min(Math.max(2, Math.ceil(days * 0.75)), 6);
  const bottomsCount = Math.min(Math.max(1, Math.ceil(days / 2.5)), 4);
  const outerCount = tempC <= 21 || isRainy ? 2 : 1;
  const shoesCount = days >= 3 ? 2 : 1;

  const picked = [
    ...byCat("top").slice(0, topsCount),
    ...byCat("bottom").slice(0, bottomsCount),
    ...byCat("dress").slice(0, Math.min(1, days >= 3 ? 1 : 0)),
    ...byCat("outerwear").slice(0, outerCount),
    ...byCat("shoes").slice(0, shoesCount),
    ...byCat("accessory").slice(0, 2),
  ];

  return Array.from(new Set(picked.map((p) => p.id)));
}

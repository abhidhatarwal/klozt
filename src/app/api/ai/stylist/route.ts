import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, clientKey } from "@/lib/rate-limit";
import { generateSmartOutfits } from "@/lib/stylist-engine";
import type { Occasion, StyleFeedback, Vibe, WardrobeItem } from "@/lib/types";
import { getSeasonFromTemp } from "@/lib/utils";

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`stylist:${clientKey(req.headers)}`, 25, 60_000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }
  const body = await req.json().catch(() => ({}));
  const items: WardrobeItem[] = Array.isArray(body.items) ? body.items : [];
  const feedback: StyleFeedback[] = Array.isArray(body.feedback) ? body.feedback : [];
  const occasion: Occasion = body.occasion || "casual";
  const vibe: Vibe = body.vibe || "minimal";
  const tempC = Number(body.tempC ?? 18);
  const isRainy = Boolean(body.isRainy);
  const mustIncludeId: string | null = body.mustIncludeId || null;
  const prompt: string = body.prompt || "";
  const seed = Number(body.seed ?? Date.now());

  if (items.length < 2) {
    return NextResponse.json({ outfits: [], engine: "smart-local" });
  }

  const cleanItems = items.filter((i) => i.status === "clean");
  const pool = cleanItems.length >= 3 ? cleanItems : items;
  const validIds = new Set(items.map((i) => i.id));
  const season = getSeasonFromTemp(tempC);

  const catalog = pool
    .map(
      (i) =>
        `- id:${i.id} | ${i.name} | cat:${i.category} | color:${i.primaryColor} | fabric:${i.fabric} | occ:${i.occasions.join(",")}`
    )
    .join("\n");

  const sysPrompt = `You are Klozt, a minimalist Gen-Z fashion stylist.
Build 3 cohesive outfits using ONLY item IDs from the closet below.
Context: occasion="${occasion}", vibe="${vibe}", temperature=${tempC}C, rainy=${isRainy}, mustIncludeId="${mustIncludeId || "none"}", userNote="${prompt}".
Return strict JSON: { "outfits": [ { "name": "2-4 word editorial look name", "itemIds": ["..."], "reasoning": "1 crisp sentence explaining color/silhouette balance", "stylingTip": "1 concise styling tweak", "score": 90 } ] }
Closet:
${catalog}`;

  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: sysPrompt }] }],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.outfits) && parsed.outfits.length > 0) {
          const filtered = parsed.outfits
            .map((o: { name?: string; itemIds?: string[]; reasoning?: string; stylingTip?: string; score?: number }) => ({
              name: o.name || "Editorial Edit",
              itemIds: (o.itemIds || []).filter((id) => validIds.has(id)),
              occasion,
              vibe,
              season,
              reasoning: o.reasoning || "Balanced neutral pairing.",
              stylingTip: o.stylingTip || "Keep accessories clean and understated.",
              score: Math.min(99, Math.max(82, Number(o.score ?? 92))),
              engine: "ai" as const,
            }))
            .filter((o: { itemIds: string[] }) => o.itemIds.length >= 2);
          if (filtered.length > 0) {
            return NextResponse.json({ outfits: filtered, engine: "ai" });
          }
        }
      }
    } catch {
      // Fallback below
    }
  }

  const openaiKey = process.env.OPENAI_API_KEY;
  if (openaiKey) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          response_format: { type: "json_object" },
          messages: [{ role: "user", content: sysPrompt }],
          max_tokens: 550,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const raw = data?.choices?.[0]?.message?.content || "{}";
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.outfits) && parsed.outfits.length > 0) {
          const filtered = parsed.outfits
            .map((o: { name?: string; itemIds?: string[]; reasoning?: string; stylingTip?: string; score?: number }) => ({
              name: o.name || "Editorial Edit",
              itemIds: (o.itemIds || []).filter((id) => validIds.has(id)),
              occasion,
              vibe,
              season,
              reasoning: o.reasoning || "Balanced neutral pairing.",
              stylingTip: o.stylingTip || "Keep accessories clean and understated.",
              score: Math.min(99, Math.max(82, Number(o.score ?? 92))),
              engine: "ai" as const,
            }))
            .filter((o: { itemIds: string[] }) => o.itemIds.length >= 2);
          if (filtered.length > 0) {
            return NextResponse.json({ outfits: filtered, engine: "ai" });
          }
        }
      }
    } catch {
      // Fallback below
    }
  }

  const outfits = generateSmartOutfits({
    items,
    occasion,
    vibe,
    tempC,
    isRainy,
    mustIncludeId,
    prompt,
    count: 3,
    seed,
    feedback,
  });

  return NextResponse.json({ outfits, engine: "smart-local" });
}

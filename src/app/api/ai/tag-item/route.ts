import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, clientKey } from "@/lib/rate-limit";
import type { Category, Occasion, Season } from "@/lib/types";

interface TagResult {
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
  engine: "ai" | "smart-local";
}

function smartHeuristicTag(
  filename: string,
  colorName: string,
  colorHex: string
): TagResult {
  const lower = filename.toLowerCase();

  let category: Category = "top";
  let subcategory = "T-Shirt";
  let fabric = "Heavy Cotton";
  let seasons: Season[] = ["all", "spring", "summer"];
  let occasions: Occasion[] = ["casual", "street"];

  if (/hoodie|sweatshirt|pullover/.test(lower)) {
    category = "top";
    subcategory = "Hoodie";
    fabric = "French Terry";
    seasons = ["autumn", "winter", "spring"];
    occasions = ["casual", "street", "gym"];
  } else if (/shirt|oxford|button/.test(lower)) {
    category = "top";
    subcategory = "Button-Down Shirt";
    fabric = "Cotton Poplin";
    seasons = ["all", "spring", "autumn"];
    occasions = ["work", "date", "casual"];
  } else if (/knit|sweater|cardigan/.test(lower)) {
    category = "top";
    subcategory = "Knit Sweater";
    fabric = "Wool Blend";
    seasons = ["autumn", "winter"];
    occasions = ["casual", "work", "date"];
  } else if (/jacket|bomber|coat|blazer|trench|puffer/.test(lower)) {
    category = "outerwear";
    subcategory = /blazer/.test(lower)
      ? "Blazer"
      : /coat|trench/.test(lower)
        ? "Coat"
        : /puffer/.test(lower)
          ? "Puffer Jacket"
          : "Bomber Jacket";
    fabric = /leather/.test(lower) ? "Leather" : "Matte Nylon";
    seasons = ["autumn", "winter", "spring"];
    occasions = ["casual", "street", "date", "work"];
  } else if (/jean|denim/.test(lower)) {
    category = "bottom";
    subcategory = "Jeans";
    fabric = "Denim";
    seasons = ["all"];
    occasions = ["casual", "street", "party"];
  } else if (/trouser|pant|chino|slack|cargo|short/.test(lower)) {
    category = "bottom";
    subcategory = /cargo/.test(lower)
      ? "Cargo Pants"
      : /short/.test(lower)
        ? "Shorts"
        : "Trousers";
    fabric = /cargo/.test(lower) ? "Cotton Twill" : "Wool Blend";
    seasons = /short/.test(lower) ? ["spring", "summer"] : ["all", "autumn", "spring"];
    occasions = /cargo/.test(lower) ? ["casual", "street"] : ["work", "date", "casual"];
  } else if (/dress|skirt|set|jumpsuit/.test(lower)) {
    category = "dress";
    subcategory = /skirt/.test(lower) ? "Skirt" : "Dress";
    fabric = "Flowy Cotton";
    seasons = ["spring", "summer", "autumn"];
    occasions = ["date", "party", "casual"];
  } else if (/shoe|sneaker|loafer|boot|sandal|mule|heel/.test(lower)) {
    category = "shoes";
    subcategory = /loafer/.test(lower)
      ? "Loafers"
      : /boot/.test(lower)
        ? "Boots"
        : "Sneakers";
    fabric = "Leather";
    seasons = ["all"];
    occasions = /loafer|boot/.test(lower)
      ? ["work", "date", "formal", "party"]
      : ["casual", "street", "work"];
  } else if (/bag|tote|sling|cap|hat|glass|belt|scarf|watch|ring/.test(lower)) {
    category = "accessory";
    subcategory = /cap|hat/.test(lower)
      ? "Cap"
      : /glass/.test(lower)
        ? "Sunglasses"
        : /belt/.test(lower)
          ? "Belt"
          : "Bag";
    fabric = /cap/.test(lower) ? "Cotton" : "Leather";
    seasons = ["all"];
    occasions = ["casual", "street", "work", "date", "party"];
  }

  return {
    name: `${colorName} ${subcategory}`,
    category,
    subcategory,
    primaryColor: colorName,
    colorHex,
    pattern: /stripe/.test(lower)
      ? "Striped"
      : /check|plaid/.test(lower)
        ? "Checkered"
        : /wash|fade|vintage/.test(lower)
          ? "Washed"
          : "Solid",
    fabric,
    seasons,
    occasions,
    notes: "Auto-tagged by Klozt local scanner — tap any chip to refine.",
    engine: "smart-local",
  };
}

function parseJsonBlock(raw: string): Record<string, unknown> | null {
  try {
    return JSON.parse(raw);
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`tag:${clientKey(req.headers)}`, 25, 60_000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }
  const body = await req.json().catch(() => ({}));
  const imageUrl: string = body.imageUrl || "";
  const filename: string = body.filename || "";
  const colorName: string = body.dominantColorName || "Neutral";
  const colorHex: string = body.dominantHex || "#D9D4CB";

  const prompt = `Analyze this clothing/fashion item image and return ONLY strict JSON with these keys:
{
  "name": "short editorial product name (3-5 words)",
  "category": one of ["top","bottom","outerwear","shoes","accessory","dress"],
  "subcategory": "e.g. T-Shirt, Hoodie, Bomber Jacket, Trousers, Sneakers, Crossbody Bag",
  "primaryColor": "2 words max",
  "colorHex": "#RRGGBB",
  "pattern": "Solid, Washed, Striped, Checkered, Graphic, Pebbled, etc.",
  "fabric": "best guess e.g. Heavy Cotton, Wool Blend, Denim, Nylon, Leather",
  "seasons": array of ["spring","summer","autumn","winter","all"],
  "occasions": array of ["casual","work","street","date","party","gym","formal"],
  "notes": "1 short styling note"
}`;

  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey && imageUrl.startsWith("data:image/")) {
    try {
      const [meta, base64Data] = imageUrl.split(",");
      const mimeType = meta.match(/data:(.*?);base64/)?.[1] || "image/jpeg";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: prompt },
                  { inline_data: { mime_type: mimeType, data: base64Data } },
                ],
              },
            ],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        const parsed = parseJsonBlock(text);
        if (parsed && parsed.name && parsed.category) {
          return NextResponse.json({
            ...parsed,
            colorHex: parsed.colorHex || colorHex,
            engine: "ai",
          });
        }
      }
    } catch {
      // Fall through cleanly
    }
  }

  const openaiKey = process.env.OPENAI_API_KEY;
  if (openaiKey && imageUrl.startsWith("data:image/")) {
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
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: prompt },
                { type: "image_url", image_url: { url: imageUrl } },
              ],
            },
          ],
          max_tokens: 350,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content || "";
        const parsed = parseJsonBlock(text);
        if (parsed && parsed.name && parsed.category) {
          return NextResponse.json({
            ...parsed,
            colorHex: parsed.colorHex || colorHex,
            engine: "ai",
          });
        }
      }
    } catch {
      // Fall through cleanly
    }
  }

  // Graceful instant local fallback
  return NextResponse.json(smartHeuristicTag(filename, colorName, colorHex));
}

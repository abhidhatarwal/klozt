import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, clientKey } from "@/lib/rate-limit";
import {
  callGeminiInteraction,
  extractJsonObject,
  generateStudioFlatLayImage,
} from "@/lib/gemini";
import type { Category, Occasion, Season } from "@/lib/types";

const VALID_CATEGORIES = new Set<Category>([
  "top",
  "bottom",
  "outerwear",
  "shoes",
  "accessory",
  "dress",
]);

function isSafeExternalUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^0\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host === "::1" ||
      host.startsWith("[")
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function decodeHtml(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, " ")
    .trim();
}

function getMeta(html: string, patterns: RegExp[]): string {
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) return decodeHtml(m[1]);
  }
  return "";
}

function isBlockedOrMaintenance(text: string): boolean {
  const lower = text.toLowerCase();
  if (!lower.trim()) return true;
  const markers = [
    "site maintenance",
    "under maintenance",
    "we'll be back",
    "temporarily unavailable",
    "access denied",
    "attention required",
    "just a moment",
    "checking your browser",
    "robot check",
    "verify you are human",
    "captcha",
    "cloudflare",
    "403 forbidden",
    "error 403",
    "error 404",
    "page not found",
    "oops! something went wrong",
    "enable javascript and cookies",
    "request blocked",
    "bot detection",
    "are you a robot",
  ];
  return markers.some((m) => lower.includes(m));
}

function extractProductJsonLd(html: string): {
  name?: string;
  brand?: string;
  image?: string;
  description?: string;
  color?: string;
  material?: string;
  category?: string;
} {
  const scripts = html.matchAll(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  );
  for (const match of scripts) {
    const raw = match[1]?.trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      const candidates: unknown[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.["@graph"])
          ? parsed["@graph"]
          : [parsed];
      for (const node of candidates) {
        if (!node || typeof node !== "object") continue;
        const obj = node as Record<string, unknown>;
        const typeVal = obj["@type"];
        const isProduct =
          typeVal === "Product" ||
          (Array.isArray(typeVal) && typeVal.includes("Product"));
        if (!isProduct) continue;

        const imgField = obj.image;
        let image: string | undefined;
        if (typeof imgField === "string") image = imgField;
        else if (Array.isArray(imgField)) {
          const first = imgField[0];
          if (typeof first === "string") image = first;
          else if (first && typeof first === "object" && "url" in first) {
            image = String((first as { url?: unknown }).url || "");
          }
        } else if (imgField && typeof imgField === "object" && "url" in imgField) {
          image = String((imgField as { url?: unknown }).url || "");
        }

        const brandField = obj.brand;
        const brand =
          typeof brandField === "string"
            ? brandField
            : brandField && typeof brandField === "object" && "name" in brandField
              ? String((brandField as { name?: unknown }).name || "")
              : undefined;

        return {
          name: typeof obj.name === "string" ? decodeHtml(obj.name) : undefined,
          brand: brand ? decodeHtml(brand) : undefined,
          image,
          description:
            typeof obj.description === "string"
              ? decodeHtml(obj.description).slice(0, 500)
              : undefined,
          color: typeof obj.color === "string" ? decodeHtml(obj.color) : undefined,
          material:
            typeof obj.material === "string" ? decodeHtml(obj.material) : undefined,
          category:
            typeof obj.category === "string" ? decodeHtml(obj.category) : undefined,
        };
      }
    } catch {
      // Ignore malformed JSON-LD block
    }
  }
  return {};
}

function extractUrlSlugHints(url: URL): string {
  const parts = url.pathname
    .split("/")
    .map((p) => decodeURIComponent(p))
    .filter(
      (p) =>
        p &&
        !/^\d+$/.test(p) &&
        !/^(buy|p|dp|gp|product|products|item|items|shop|en|in|us|uk|html?)$/i.test(p)
    )
    .map((p) => p.replace(/\.html?$/i, "").replace(/[-_+]+/g, " ").trim())
    .filter((p) => p.length >= 2);
  return parts.join(" | ").slice(0, 260);
}

async function fetchImageAsDataUrl(rawUrl: string): Promise<string | null> {
  const safe = isSafeExternalUrl(rawUrl);
  if (!safe) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(safe.toString(), {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8",
      },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const ct = (res.headers.get("content-type") || "").split(";")[0].trim();
    if (!ct.startsWith("image/")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 1500 || buf.length > 4_000_000) return null;
    return `data:${ct};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`import:${clientKey(req.headers)}`, 15, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many import requests. Try again in a minute." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const rawUrl = String(body.url || "").trim();
  const safeUrl = isSafeExternalUrl(rawUrl);
  if (!safeUrl) {
    return NextResponse.json(
      { error: "Please enter a valid public https:// product link." },
      { status: 400 }
    );
  }

  const slugHints = extractUrlSlugHints(safeUrl);
  const storeHost = safeUrl.hostname.replace(/^www\./, "").split(".")[0];
  const fallbackStoreName =
    storeHost.charAt(0).toUpperCase() + storeHost.slice(1);

  let pageBlocked = false;
  let extractedTitle = "";
  let extractedBrand = "";
  let extractedImage = "";
  let extractedDesc = "";
  let extractedColor = "";
  let extractedMaterial = "";
  let extractedCategory = "";

  // 1. Fetch public HTML and parse JSON-LD + OpenGraph metadata
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(safeUrl.toString(), {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    clearTimeout(timer);

    if (!res.ok) {
      pageBlocked = true;
    } else {
      const html = (await res.text()).slice(0, 350_000);
      const rawTitle = getMeta(html, [
        /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i,
        /<title[^>]*>([^<]+)<\/title>/i,
      ]);

      const ld = extractProductJsonLd(html);
      const ogImage = getMeta(html, [
        /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
        /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
      ]);

      const candidateTitle = ld.name || rawTitle;
      if (isBlockedOrMaintenance(candidateTitle) && !ld.name && !ld.image) {
        pageBlocked = true;
      } else {
        extractedTitle = candidateTitle;
        extractedBrand =
          ld.brand ||
          getMeta(html, [
            /<meta[^>]+property=["']product:brand["'][^>]+content=["']([^"']+)["']/i,
            /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i,
          ]) ||
          fallbackStoreName;
        extractedImage = ld.image || ogImage;
        extractedDesc =
          ld.description ||
          getMeta(html, [
            /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i,
            /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i,
          ]);
        extractedColor =
          ld.color ||
          getMeta(html, [
            /<meta[^>]+property=["']product:color["'][^>]+content=["']([^"']+)["']/i,
          ]);
        extractedMaterial = ld.material || "";
        extractedCategory = ld.category || "";
      }
    }
  } catch {
    pageBlocked = true;
  }

  // Normalize relative image URL
  if (extractedImage && extractedImage.startsWith("//")) {
    extractedImage = `https:${extractedImage}`;
  } else if (extractedImage && extractedImage.startsWith("/")) {
    extractedImage = new URL(extractedImage, safeUrl.origin).toString();
  }

  // If the store blocked automated access AND the URL itself has no product clues, stop cleanly
  const hasAnySignal =
    Boolean(extractedTitle) || Boolean(extractedImage) || slugHints.length >= 6;
  if (!hasAnySignal) {
    return NextResponse.json(
      {
        error:
          "This store blocked direct link access. Upload a quick screenshot of the product instead.",
      },
      { status: 422 }
    );
  }

  // 2. Try fetching the product image as a data URL so Gemini Vision can inspect it directly
  let imageDataUrl: string | null = null;
  if (extractedImage) {
    imageDataUrl = await fetchImageAsDataUrl(extractedImage);
  }

  // 3. Ask Gemini AI to inspect the page metadata + URL slug (+ image if loaded)
  const prompt = `You are a fashion product catalog parser for a digital wardrobe app.
Extract the exact garment details from this product link data${imageDataUrl ? " and attached product image" : ""}.
Store domain: ${safeUrl.hostname}
URL slug clues: ${slugHints || "none"}
Page title: ${extractedTitle || "unavailable (store blocked direct fetch)"}
Brand hint: ${extractedBrand || "unknown"}
Color hint: ${extractedColor || "unknown"}
Material hint: ${extractedMaterial || "unknown"}
Category hint: ${extractedCategory || "unknown"}
Description: ${extractedDesc || "none"}

Rules:
- Remove store suffixes like "Buy online at Myntra", "| Zara India", "H&M", "- Amazon.in" from the name.
- Keep "name" crisp and editorial (3 to 6 words, e.g. "Navy Checked Cotton Shirt").
- Pick the EXACT right wardrobe "category" from: "top" | "bottom" | "outerwear" | "shoes" | "accessory" | "dress".
  (Examples: Blazer/Jacket/Coat/Bomber = "outerwear", Shirt/T-Shirt/Kurta/Hoodie/Sweater/Top = "top", Jeans/Trousers/Chinos/Cargo/Shorts/Pajama = "bottom", Sneakers/Loafers/Boots/Sandals = "shoes", Bag/Cap/Belt/Watch/Sunglasses = "accessory", Dress/Skirt/Co-ord Set = "dress".)
- Do NOT return "Site Maintenance" or generic error text.
- Write a crisp "visualDescription" describing the exact color shade, collar/neck, pattern, sleeves, buttons, pockets, fit, and fabric for studio flat-lay image generation.

Return ONLY strict raw JSON with NO markdown fences:
{
  "name": "concise garment name",
  "brand": "brand name or empty string",
  "category": "top" | "bottom" | "outerwear" | "shoes" | "accessory" | "dress",
  "subcategory": "e.g. Button-Down Shirt, Blazer, Kurta, Jeans, Sneakers",
  "primaryColor": "2 words max",
  "colorHex": "#RRGGBB",
  "pattern": "Solid | Plaid | Striped | Printed | Embroidered | Washed | Textured",
  "fabric": "Cotton | Linen | Denim | Wool Blend | Leather | Nylon | Polyester",
  "visualDescription": "detailed visual product description for studio flat-lay",
  "seasons": ["spring"|"summer"|"autumn"|"winter"|"all"],
  "occasions": ["casual"|"work"|"street"|"date"|"party"|"gym"|"formal"],
  "notes": "1 short styling note"
}`;

  const gemini = await callGeminiInteraction({
    prompt,
    imageDataUrl: imageDataUrl || undefined,
  });
  const parsed = gemini ? extractJsonObject(gemini.text) : null;

  const finalName = String(
    parsed?.name || extractedTitle || slugHints.split("|").pop() || "Imported Piece"
  )
    .replace(/\s*[\|\-–]\s*(buy|shop|online|myntra|zara|h&m|ajio|uniqlo|amazon|flipkart).*$/i, "")
    .trim()
    .slice(0, 70);

  if (isBlockedOrMaintenance(finalName)) {
    return NextResponse.json(
      {
        error:
          "This store is blocking automated access right now. Upload a screenshot of the product instead.",
      },
      { status: 422 }
    );
  }

  const rawCat = String(parsed?.category || "top") as Category;
  const finalCategory: Category = VALID_CATEGORIES.has(rawCat) ? rawCat : "top";
  const finalPrimaryColor = String(parsed?.primaryColor || extractedColor || "Neutral").slice(0, 30);
  const finalSubcategory = String(parsed?.subcategory || "Item").slice(0, 40);
  const finalColorHex = /^#[0-9a-fA-F]{6}$/.test(String(parsed?.colorHex || ""))
    ? String(parsed?.colorHex)
    : "#8A857D";
  const finalVisualDesc = String(parsed?.visualDescription || extractedDesc || "").slice(0, 360);

  // 4. If we couldn't fetch a real product photo (store blocked direct fetch), generate a free studio flat-lay!
  let finalImageUrl = imageDataUrl || extractedImage || "";
  let studioGenerated = false;
  if (!finalImageUrl && finalName) {
    const gen = await generateStudioFlatLayImage({
      imageDataUrl: "",
      garmentName: finalName,
      primaryColor: finalPrimaryColor,
      subcategory: finalSubcategory,
      visualDescription: finalVisualDesc,
    });
    if (gen.ok) {
      finalImageUrl = gen.dataUrl;
      studioGenerated = true;
    }
  }

  return NextResponse.json({
    title: finalName,
    brand: String(parsed?.brand || extractedBrand || fallbackStoreName).slice(0, 50),
    imageUrl: finalImageUrl,
    category: finalCategory,
    subcategory: finalSubcategory,
    primaryColor: finalPrimaryColor,
    colorHex: finalColorHex,
    pattern: String(parsed?.pattern || "Solid"),
    fabric: String(parsed?.fabric || extractedMaterial || "Cotton"),
    visualDescription: finalVisualDesc,
    seasons:
      Array.isArray(parsed?.seasons) && parsed.seasons.length
        ? (parsed.seasons as Season[])
        : ["all"],
    occasions:
      Array.isArray(parsed?.occasions) && parsed.occasions.length
        ? (parsed.occasions as Occasion[])
        : ["casual"],
    notes: String(parsed?.notes || "").slice(0, 140),
    sourceUrl: safeUrl.toString(),
    partialFromLink: pageBlocked,
    studioGenerated,
  });
}

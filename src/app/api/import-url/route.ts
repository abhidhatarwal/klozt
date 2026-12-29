import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, clientKey } from "@/lib/rate-limit";

function isSafeExternalUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    const host = parsed.hostname.toLowerCase();
    // Basic SSRF protection against loopback/private hosts
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host === "::1"
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function getMeta(html: string, patterns: RegExp[]): string {
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) return m[1].trim().replace(/&amp;/g, "&").replace(/&quot;/g, '"');
  }
  return "";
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
      { error: "Please enter a valid public https:// product URL." },
      { status: 400 }
    );
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(safeUrl.toString(), {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; KloztBot/1.0)",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    clearTimeout(timer);

    if (!res.ok) {
      return NextResponse.json(
        { error: "Store blocked automated fetch — upload a screenshot instead." },
        { status: 422 }
      );
    }

    const html = (await res.text()).slice(0, 220_000);
    const title = getMeta(html, [
      /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i,
      /<title[^>]*>([^<]+)<\/title>/i,
    ]);
    let imageUrl = getMeta(html, [
      /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
      /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
    ]);
    if (imageUrl && imageUrl.startsWith("/")) {
      imageUrl = new URL(imageUrl, safeUrl.origin).toString();
    }
    const priceRaw = getMeta(html, [
      /<meta[^>]+property=["']product:price:amount["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+property=["']og:price:amount["'][^>]+content=["']([^"']+)["']/i,
    ]);
    const brandRaw =
      getMeta(html, [
        /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+property=["']product:brand["'][^>]+content=["']([^"']+)["']/i,
      ]) || safeUrl.hostname.replace(/^www\./, "").split(".")[0];

    if (!imageUrl && !title) {
      return NextResponse.json(
        { error: "Could not detect product metadata — try uploading a screenshot." },
        { status: 422 }
      );
    }

    return NextResponse.json({
      title: title.slice(0, 80),
      imageUrl,
      brand: brandRaw.charAt(0).toUpperCase() + brandRaw.slice(1),
      price: Number(priceRaw.replace(/[^0-9.]/g, "")) || 0,
      sourceUrl: safeUrl.toString(),
    });
  } catch {
    return NextResponse.json(
      { error: "Store timed out or blocked fetch — upload a screenshot instead." },
      { status: 422 }
    );
  }
}

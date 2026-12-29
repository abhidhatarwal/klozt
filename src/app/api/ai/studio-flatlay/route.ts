import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, clientKey } from "@/lib/rate-limit";
import { generateStudioFlatLayImage } from "@/lib/gemini";

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`flatlay:${clientKey(req.headers)}`, 20, 60_000);
  if (!rl.ok) {
    return NextResponse.json({ ok: false, reason: "rate_limit" }, { status: 429 });
  }

  const body = await req.json().catch(() => ({}));
  const imageUrl: string = body.imageUrl || "";
  const garmentName: string = body.name || "Garment";
  const primaryColor: string = body.primaryColor || "";
  const subcategory: string = body.subcategory || "Clothing";

  if (!imageUrl.startsWith("data:image/")) {
    return NextResponse.json({ ok: false, reason: "invalid_image" }, { status: 400 });
  }

  const result = await generateStudioFlatLayImage({
    imageDataUrl: imageUrl,
    garmentName,
    primaryColor,
    subcategory,
  });

  if (!result) {
    return NextResponse.json({ ok: false, reason: "unavailable" });
  }

  return NextResponse.json({
    ok: true,
    imageUrl: result.dataUrl,
    model: result.model,
  });
}

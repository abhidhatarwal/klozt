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
  const visualDescription: string = body.visualDescription || "";

  if (!imageUrl.startsWith("data:image/") && !garmentName.trim()) {
    return NextResponse.json({ ok: false, reason: "invalid_image" }, { status: 400 });
  }

  const result = await generateStudioFlatLayImage({
    imageDataUrl: imageUrl,
    garmentName,
    primaryColor,
    subcategory,
    visualDescription,
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, reason: result.reason });
  }

  return NextResponse.json({
    ok: true,
    imageUrl: result.dataUrl,
    model: result.model,
  });
}

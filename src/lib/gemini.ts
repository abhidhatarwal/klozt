/**
 * Google Gemini + multi-provider AI client for Klozt:
 *   1. Vision & structured outfit extraction via v1beta/interactions
 *   2. Exact-detail studio flat-lay image generation
 *      (Cloudflare Workers AI free FLUX -> Gemini Image -> OpenAI -> Fal.ai)
 */

interface InteractionStep {
  type?: string;
  content?: { type?: string; text?: string }[];
}

interface InteractionResponse {
  status?: string;
  model?: string;
  steps?: InteractionStep[];
}

export interface GeminiCallOptions {
  prompt: string;
  imageDataUrl?: string;
}

export function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
}

export async function callGeminiInteraction(
  opts: GeminiCallOptions
): Promise<{ text: string; model: string } | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const models = Array.from(
    new Set([
      "gemini-3.5-flash-lite",
      process.env.GEMINI_MODEL || "gemini-4-hydrogen",
      "gemini-3.1-flash-lite",
    ])
  );

  const input: unknown =
    opts.imageDataUrl && opts.imageDataUrl.startsWith("data:image/")
      ? (() => {
          const [meta, base64Data] = opts.imageDataUrl.split(",");
          const mimeType = meta.match(/data:(.*?);base64/)?.[1] || "image/jpeg";
          return [
            { type: "image", mime_type: mimeType, data: base64Data },
            { type: "text", text: opts.prompt },
          ];
        })()
      : opts.prompt;

  for (const model of models) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 14_000);
      const res = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/interactions",
        {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({ model, input }),
        }
      );
      clearTimeout(timer);

      if (!res.ok) continue;

      const data = (await res.json()) as InteractionResponse;
      const modelSteps = (data.steps || []).filter((s) => s.type === "model_output");
      const text = modelSteps
        .flatMap((s) => s.content || [])
        .filter((c) => c.type === "text" && typeof c.text === "string")
        .map((c) => c.text)
        .join("\n")
        .trim();

      if (text) {
        return { text, model: data.model || model };
      }
    } catch {
      // Try next model
    }
  }

  return null;
}

export type StudioFlatLayResult =
  | { ok: true; dataUrl: string; model: string }
  | { ok: false; reason: "quota_exceeded" | "no_key" | "failed" };

/**
 * Generates a brand-new high-quality Myntra/COS-style studio flat-lay product photograph
 * recreating the EXACT garment from the reference photo (same color, pattern, buttons,
 * collar, sleeves, fabric texture, embroidery, sole). ZERO person, face, hands, or room.
 *
 * Provider priority:
 *   1. Cloudflare Workers AI @cf/black-forest-labs/flux-1-schnell (100% free tier, no card)
 *   2. Gemini native image-to-image (GEMINI_API_KEY, if paid tier enabled)
 *   3. OpenAI gpt-image-2 family edit (OPENAI_API_KEY, if credits available)
 *   4. Hugging Face Inference Providers (HF_TOKEN, if credits available)
 */
export async function generateStudioFlatLayImage(opts: {
  imageDataUrl: string;
  garmentName: string;
  primaryColor: string;
  subcategory: string;
  visualDescription?: string;
}): Promise<StudioFlatLayResult> {
  const detail = opts.visualDescription
    ? `\nExact visual details to preserve faithfully: ${opts.visualDescription}`
    : "";

  const imagePrompt = `Generate a brand-new high-resolution e-commerce studio flat-lay product photograph (like Myntra, Zara, or COS) showing ONLY this single isolated garment: "${opts.primaryColor} ${opts.garmentName}" (${opts.subcategory}).${detail}
Strict rules:
- Faithfully recreate the exact same garment color, pattern, checks/stripes/embroidery, collar, placket, buttons, pockets, sleeves, cuffs, and fabric texture from the reference image.
- Neatly laid flat (or upright 3/4 view for shoes/bags), smoothly pressed, centered cleanly with generous padding.
- Pure solid warm off-white studio background (#F4F2EE) with soft diffused natural lighting and a subtle contact shadow.
- ABSOLUTELY NO person, NO face, NO head, NO neck, NO skin, NO hands, NO phone, NO mirror, NO room background, NO hanger, NO watermark, NO text.`;

  const flatLayTextPrompt = [
    `Professional e-commerce studio flat-lay product photography of ONE single isolated ${opts.primaryColor} ${opts.garmentName} (${opts.subcategory}), neatly laid flat and smoothly pressed, centered cleanly with generous margin.`,
    opts.visualDescription ? `Exact details: ${opts.visualDescription}.` : "",
    "Pure solid warm off-white seamless studio background (#F4F2EE), soft diffused overhead daylight, subtle crisp contact shadow, high-resolution fabric weave texture, Zara and COS catalog aesthetic.",
    "Strictly product-only: no person, no mannequin, no body, no head, no face, no neck, no hands, no hanger, no background objects, no text, no logo, no watermark.",
  ]
    .filter(Boolean)
    .join(" ");

  const hasDataImage = opts.imageDataUrl.startsWith("data:image/");
  const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const cfToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const geminiKey = process.env.GEMINI_API_KEY;
  let sawQuotaError = false;

  // 1. Cloudflare Workers AI FLUX.1 Schnell (10,000 free neurons/day, no card required)
  if (cfAccountId && cfToken) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 22_000);
      const res = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
        {
          method: "POST",
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${cfToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            prompt: flatLayTextPrompt,
            steps: 6,
          }),
        }
      );
      clearTimeout(timer);

      if (res.status === 429) {
        sawQuotaError = true;
      } else if (res.ok) {
        const json = (await res.json()) as {
          success?: boolean;
          result?: { image?: string };
        };
        const b64 = json?.result?.image;
        if (json?.success !== false && typeof b64 === "string" && b64.length > 100) {
          const mime = b64.startsWith("iVBOR") ? "image/png" : "image/jpeg";
          return {
            ok: true,
            dataUrl: `data:${mime};base64,${b64}`,
            model: "cf/flux-1-schnell",
          };
        }
      }
    } catch {
      // Fall through to secondary providers
    }
  }

  // 2. Try Gemini image generation models
  if (geminiKey && hasDataImage) {
    const [meta, base64Data] = opts.imageDataUrl.split(",");
    const mimeType = meta.match(/data:(.*?);base64/)?.[1] || "image/jpeg";
    const imageModels = [
      "gemini-3.1-flash-lite-image",
      "gemini-3.1-flash-image",
      "gemini-2.5-flash-image",
    ];

    for (const model of imageModels) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 22_000);
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
          {
            method: "POST",
            signal: controller.signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { text: imagePrompt },
                    { inlineData: { mimeType, data: base64Data } },
                  ],
                },
              ],
              generationConfig: {
                responseModalities: ["IMAGE"],
              },
            }),
          }
        );
        clearTimeout(timer);

        if (res.status === 429) {
          sawQuotaError = true;
          break;
        }
        if (!res.ok) continue;

        const json = await res.json();
        const part = json?.candidates?.[0]?.content?.parts?.find(
          (p: { inlineData?: { mimeType?: string; data?: string } }) => p?.inlineData?.data
        );
        if (part?.inlineData?.data) {
          const outMime = part.inlineData.mimeType || "image/png";
          return {
            ok: true,
            dataUrl: `data:${outMime};base64,${part.inlineData.data}`,
            model,
          };
        }
      } catch {
        // Try next model
      }
    }
  }

  // 3. OpenAI gpt-image-2 family edit endpoint (if OPENAI_API_KEY is configured)
  const openaiKey = process.env.OPENAI_API_KEY;
  if (openaiKey && hasDataImage) {
    const [meta, base64Data] = opts.imageDataUrl.split(",");
    const mimeType = meta.match(/data:(.*?);base64/)?.[1] || "image/jpeg";
    const binary = Buffer.from(base64Data, "base64");
    const openaiModels = ["gpt-image-2.6-flare", "gpt-image-2.5-flare", "gpt-image-2"];

    for (const model of openaiModels) {
      try {
        const form = new FormData();
        form.append("model", model);
        form.append("prompt", imagePrompt);
        form.append("size", "1024x1024");
        form.append("image", new Blob([binary], { type: mimeType }), "garment.jpg");

        const res = await fetch("https://api.openai.com/v1/images/edits", {
          method: "POST",
          headers: { Authorization: `Bearer ${openaiKey}` },
          body: form,
        });
        if (res.status === 429) {
          sawQuotaError = true;
          break;
        }
        if (!res.ok) continue;
        const json = await res.json();
        const b64 = json?.data?.[0]?.b64_json;
        if (b64) {
          return {
            ok: true,
            dataUrl: `data:image/png;base64,${b64}`,
            model,
          };
        }
      } catch {
        // Try next OpenAI model
      }
    }
  }

  // 4. Optional fallback: Hugging Face Inference Providers (HF_TOKEN)
  const hfToken = process.env.HF_TOKEN;
  if (hfToken) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 24_000);
      const res = await fetch(
        "https://router.huggingface.co/fal-ai/fal-ai/flux-kontext/dev",
        {
          method: "POST",
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${hfToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            prompt: imagePrompt,
            ...(hasDataImage ? { image_url: opts.imageDataUrl } : {}),
          }),
        }
      );
      clearTimeout(timer);
      if (res.status === 402 || res.status === 429) {
        sawQuotaError = true;
      } else if (res.ok) {
        const ct = res.headers.get("content-type") || "";
        if (ct.startsWith("image/")) {
          const buf = Buffer.from(await res.arrayBuffer());
          return {
            ok: true,
            dataUrl: `data:${ct.split(";")[0]};base64,${buf.toString("base64")}`,
            model: "hf/flux-kontext-dev",
          };
        }
        const json = await res.json();
        const url = json?.images?.[0]?.url || json?.image?.url;
        if (url) {
          const imgRes = await fetch(url);
          if (imgRes.ok) {
            const imgCt = imgRes.headers.get("content-type") || "image/jpeg";
            const buf = Buffer.from(await imgRes.arrayBuffer());
            return {
              ok: true,
              dataUrl: `data:${imgCt.split(";")[0]};base64,${buf.toString("base64")}`,
              model: "hf/flux-kontext-dev",
            };
          }
        }
      }
    } catch {
      // Fall through
    }
  }

  if (sawQuotaError) return { ok: false, reason: "quota_exceeded" };
  if (!(cfAccountId && cfToken) && !geminiKey && !openaiKey && !hfToken) {
    return { ok: false, reason: "no_key" };
  }
  return { ok: false, reason: "failed" };
}

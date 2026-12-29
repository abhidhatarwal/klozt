/**
 * Google Gemini API client supporting:
 *   1. Vision & structured extraction via v1beta/interactions (with fast model fallback chain)
 *   2. Studio flat-lay image generation via generateContent when image-gen quota is available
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

  // Put ultra-fast, high-availability gemini-3.5-flash-lite right after primary (or first if primary spikes)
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

/**
 * Generates a Myntra/COS-style isolated studio flat-lay product image of a single
 * garment from a reference photo. Returns null cleanly if image-gen quota (429) is unavailable.
 */
export async function generateStudioFlatLayImage(opts: {
  imageDataUrl: string;
  garmentName: string;
  primaryColor: string;
  subcategory: string;
}): Promise<{ dataUrl: string; model: string } | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !opts.imageDataUrl.startsWith("data:image/")) return null;

  const [meta, base64Data] = opts.imageDataUrl.split(",");
  const mimeType = meta.match(/data:(.*?);base64/)?.[1] || "image/jpeg";

  const imagePrompt = `Create a professional e-commerce studio flat-lay product photograph (like Myntra, Zara, or COS) showing ONLY this single garment: "${opts.primaryColor} ${opts.garmentName}" (${opts.subcategory}) copied faithfully from the reference image (keep exact color, pattern, embroidery, collar, sleeves, fabric texture, and buttons).
Rules:
- Centered cleanly on a completely solid pure warm off-white background (#F4F2EE) with generous margins.
- NO person, NO face, NO head, NO hands, NO phone, NO room background, NO hangers, NO text, NO watermarks.
- Smoothly pressed, neat flat-lay presentation with soft natural studio lighting.`;

  const imageModels = [
    "gemini-3.1-flash-lite-image",
    "gemini-3.1-flash-image",
    "gemini-2.5-flash-image",
  ];

  for (const model of imageModels) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 16_000);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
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

      if (!res.ok) {
        if (res.status === 429) return null; // Quota unavailable — don't spam other models
        continue;
      }

      const json = await res.json();
      const part = json?.candidates?.[0]?.content?.parts?.find(
        (p: { inlineData?: { mimeType?: string; data?: string } }) => p?.inlineData?.data
      );
      if (part?.inlineData?.data) {
        const outMime = part.inlineData.mimeType || "image/png";
        return {
          dataUrl: `data:${outMime};base64,${part.inlineData.data}`,
          model,
        };
      }
    } catch {
      // Try next image model
    }
  }

  return null;
}

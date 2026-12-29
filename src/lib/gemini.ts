/**
 * Google Gemini Interactions API client (v1beta/interactions).
 * Tries the configured GEMINI_MODEL (default: "gemini-4-hydrogen") and
 * seamlessly falls back to "gemini-3.5-flash-lite" on temporary 503 spikes.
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

  const primary = process.env.GEMINI_MODEL || "gemini-4-hydrogen";
  const models = Array.from(new Set([primary, "gemini-3.5-flash-lite"]));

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
      // Try next fallback model
    }
  }

  return null;
}

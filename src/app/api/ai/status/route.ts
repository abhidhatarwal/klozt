import { NextResponse } from "next/server";

export async function GET() {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  const hasOpenAI = Boolean(process.env.OPENAI_API_KEY);
  const geminiModel = process.env.GEMINI_MODEL || "gemini-4-hydrogen";
  const hasSupabase = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );

  return NextResponse.json({
    liveAI: hasGemini || hasOpenAI,
    provider: hasGemini
      ? `Gemini (${geminiModel})`
      : hasOpenAI
        ? "OpenAI Vision"
        : "Smart Local Engine",
    cloudSync: hasSupabase,
  });
}

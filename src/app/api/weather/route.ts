import { NextRequest, NextResponse } from "next/server";

function mapWmoCode(code: number): { condition: string; isRainy: boolean } {
  if (code === 0) return { condition: "Clear", isRainy: false };
  if (code <= 3) return { condition: "Partly Cloudy", isRainy: false };
  if (code <= 48) return { condition: "Misty", isRainy: false };
  if (code <= 67) return { condition: "Light Rain", isRainy: true };
  if (code <= 77) return { condition: "Snowy", isRainy: true };
  if (code <= 82) return { condition: "Showers", isRainy: true };
  return { condition: "Stormy", isRainy: true };
}

export async function GET(req: NextRequest) {
  const city = (req.nextUrl.searchParams.get("city") || "Tokyo").trim();

  try {
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        city
      )}&count=1&language=en&format=json`,
      { next: { revalidate: 3600 } }
    );

    if (!geoRes.ok) throw new Error("Geocoding failed");
    const geoJson = await geoRes.json();
    const first = geoJson?.results?.[0];
    if (!first) throw new Error("City not found");

    const weatherRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${first.latitude}&longitude=${first.longitude}&current=temperature_2m,relative_humidity_2m,weather_code&timezone=auto`,
      { next: { revalidate: 1800 } }
    );

    if (!weatherRes.ok) throw new Error("Weather fetch failed");
    const weatherJson = await weatherRes.json();
    const current = weatherJson?.current;
    const code = Number(current?.weather_code ?? 1);
    const { condition, isRainy } = mapWmoCode(code);

    return NextResponse.json({
      city: first.name || city,
      tempC: Math.round(Number(current?.temperature_2m ?? 18)),
      condition,
      isRainy,
      code,
      humidity: Math.round(Number(current?.relative_humidity_2m ?? 54)),
      updatedAt: new Date().toISOString(),
      source: "live",
    });
  } catch {
    return NextResponse.json({
      city,
      tempC: 17,
      condition: "Crisp & Clear",
      isRainy: false,
      code: 1,
      humidity: 52,
      updatedAt: new Date().toISOString(),
      source: "fallback",
    });
  }
}

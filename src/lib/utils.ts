import type { Season, UserProfile } from "./types";

const CURRENCY_SYMBOL: Record<UserProfile["currency"], string> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
};

export function formatMoney(
  amount: number,
  currency: UserProfile["currency"] = "USD"
): string {
  const symbol = CURRENCY_SYMBOL[currency] ?? "$";
  if (amount >= 1000) {
    return `${symbol}${Math.round(amount).toLocaleString("en-US")}`;
  }
  return `${symbol}${amount % 1 === 0 ? amount : amount.toFixed(2)}`;
}

export function formatTemp(tempC: number, unit: "C" | "F" = "C"): string {
  if (unit === "F") {
    return `${Math.round((tempC * 9) / 5 + 32)}°F`;
  }
  return `${Math.round(tempC)}°C`;
}

export function costPerWear(price: number, wearCount: number): number {
  if (!price || price <= 0) return 0;
  return price / Math.max(1, wearCount);
}

export function daysSince(isoDate: string | null): number | null {
  if (!isoDate) return null;
  const diff = Date.now() - new Date(isoDate).getTime();
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

export function formatShortDate(isoDate: string | null): string {
  if (!isoDate) return "Never";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return "Never";
  const days = daysSince(isoDate);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days !== null && days < 7) return `${days}d ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getSeasonFromTemp(tempC: number): Season {
  if (tempC >= 25) return "summer";
  if (tempC >= 18) return "spring";
  if (tempC >= 11) return "autumn";
  return "winter";
}

export function nextItemCode(existingCount: number): string {
  return `NO. ${String(existingCount + 1).padStart(3, "0")}`;
}

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

export type Category =
  | "top"
  | "bottom"
  | "outerwear"
  | "shoes"
  | "accessory"
  | "dress";

export type Season = "spring" | "summer" | "autumn" | "winter" | "all";

export type Occasion =
  | "casual"
  | "work"
  | "street"
  | "date"
  | "party"
  | "gym"
  | "formal";

export type ItemStatus = "clean" | "laundry" | "dry_clean";

export type Vibe =
  | "minimal"
  | "baggy"
  | "quiet-luxury"
  | "street"
  | "layered"
  | "bold";

export interface WardrobeItem {
  id: string;
  code: string;
  name: string;
  imageUrl: string;
  category: Category;
  subcategory: string;
  primaryColor: string;
  colorHex: string;
  pattern: string;
  fabric: string;
  seasons: Season[];
  occasions: Occasion[];
  brand: string;
  size: string;
  price: number;
  purchaseDate: string;
  status: ItemStatus;
  wearCount: number;
  lastWornAt: string | null;
  favorite: boolean;
  notes: string;
  createdAt: string;
}

export interface Outfit {
  id: string;
  name: string;
  itemIds: string[];
  occasion: Occasion;
  vibe: Vibe;
  season: Season;
  aiReasoning: string;
  score: number;
  favorite: boolean;
  wearCount: number;
  createdAt: string;
  source: "ai" | "manual";
}

export interface WearLog {
  id: string;
  date: string; // YYYY-MM-DD
  outfitId: string | null;
  outfitName: string;
  itemIds: string[];
  weatherTemp?: number;
  note?: string;
}

export interface UserProfile {
  name: string;
  city: string;
  currency: "INR" | "USD" | "EUR" | "GBP";
  tempUnit: "C" | "F";
  preferredVibes: Vibe[];
}

export interface WeatherData {
  city: string;
  tempC: number;
  condition: string;
  isRainy: boolean;
  code: number;
  humidity: number;
  updatedAt: string;
  source: "live" | "fallback";
}

export interface SuggestedOutfit {
  name: string;
  itemIds: string[];
  occasion: Occasion;
  vibe: Vibe;
  season: Season;
  reasoning: string;
  stylingTip: string;
  score: number;
  engine: "ai" | "smart-local";
}

export const CATEGORIES: { value: Category; label: string; short: string }[] = [
  { value: "top", label: "Tops", short: "Tops" },
  { value: "bottom", label: "Bottoms", short: "Bottoms" },
  { value: "outerwear", label: "Outerwear", short: "Layers" },
  { value: "shoes", label: "Shoes", short: "Shoes" },
  { value: "accessory", label: "Accessories", short: "Acc." },
  { value: "dress", label: "Dresses & Sets", short: "Sets" },
];

export const OCCASIONS: { value: Occasion; label: string; emoji: string }[] = [
  { value: "casual", label: "Casual", emoji: "☕" },
  { value: "street", label: "Street", emoji: "🛹" },
  { value: "work", label: "College / Work", emoji: "💻" },
  { value: "date", label: "Date Night", emoji: "🕯" },
  { value: "party", label: "Night Out", emoji: "✨" },
  { value: "formal", label: "Formal", emoji: "🖤" },
  { value: "gym", label: "Gym / Active", emoji: "⚡" },
];

export const VIBES: { value: Vibe; label: string }[] = [
  { value: "minimal", label: "Minimal" },
  { value: "baggy", label: "Baggy Fit" },
  { value: "quiet-luxury", label: "Quiet Lux" },
  { value: "street", label: "Off-Duty" },
  { value: "layered", label: "Layered" },
  { value: "bold", label: "Statement" },
];

export const SEASONS: { value: Season; label: string }[] = [
  { value: "all", label: "All Season" },
  { value: "spring", label: "Spring" },
  { value: "summer", label: "Summer" },
  { value: "autumn", label: "Autumn" },
  { value: "winter", label: "Winter" },
];

export const STATUS_META: Record<
  ItemStatus,
  { label: string; dot: string; bg: string; ink: string }
> = {
  clean: {
    label: "Clean",
    dot: "#22a06b",
    bg: "#e4eee4",
    ink: "#245133",
  },
  laundry: {
    label: "In Laundry",
    dot: "#d97706",
    bg: "#f7ecda",
    ink: "#825216",
  },
  dry_clean: {
    label: "Dry Clean",
    dot: "#c24141",
    bg: "#f6e4e4",
    ink: "#7f2929",
  },
};

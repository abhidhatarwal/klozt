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

export type ColorSeason =
  | "Neutral / All"
  | "Warm Autumn"
  | "Warm Spring"
  | "Cool Winter"
  | "Cool Summer";

export type SilhouetteFit = "oversized" | "relaxed" | "tailored" | "cropped";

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
  // v2 fields (optional for seamless migration)
  wearsSinceWash?: number;
  maxWearsBeforeLaundry?: number;
  careNotes?: string;
  collections?: string[];
  lentTo?: string | null;
  lentAt?: string | null;
  archived?: boolean;
  archiveReason?: "sold" | "donated" | "retired" | null;
  resalePrice?: number;
  resaleUrl?: string;
}

export interface CanvasPlacement {
  itemId: string;
  x: number; // % 0..100
  y: number; // % 0..100
  scale: number; // 0.5..1.8
  z: number;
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
  canvas?: {
    backdrop: "paper" | "stone" | "obsidian" | "volt";
    placements: CanvasPlacement[];
  };
}

export interface WearLog {
  id: string;
  date: string; // YYYY-MM-DD
  outfitId: string | null;
  outfitName: string;
  itemIds: string[];
  weatherTemp?: number;
  note?: string;
  selfieUrl?: string;
  rating?: "up" | "down";
}

export interface PlannedLook {
  id: string;
  date: string; // YYYY-MM-DD
  event: string;
  outfitName: string;
  itemIds: string[];
  outfitId?: string | null;
  note?: string;
}

export interface PackingItem {
  itemId: string;
  packed: boolean;
}

export interface PackingList {
  id: string;
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  tempC: number;
  isRainy: boolean;
  vibe: Vibe;
  items: PackingItem[];
  createdAt: string;
}

export interface WishlistItem {
  id: string;
  name: string;
  imageUrl: string;
  category: Category;
  primaryColor: string;
  colorHex: string;
  brand: string;
  price: number;
  sourceUrl?: string;
  compatibilityScore: number;
  matchingItemIds: string[];
  notes: string;
  createdAt: string;
}

export interface StyleFeedback {
  id: string;
  itemIds: string[];
  sentiment: "up" | "down";
  tag?: string; // e.g., "Too cold", "Compliments", "Loved fit"
  createdAt: string;
}

export interface UserProfile {
  name: string;
  username?: string;
  city: string;
  currency: "INR" | "USD" | "EUR" | "GBP";
  tempUnit: "C" | "F";
  preferredVibes: Vibe[];
  theme?: "light" | "dark";
  colorSeason?: ColorSeason;
  silhouette?: SilhouetteFit;
  heightCm?: number;
  autoLaundryPrompt?: boolean;
  customCollections?: string[];
  onboardingDone?: boolean;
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

export const DEFAULT_LAUNDRY_LIMIT: Record<Category, number> = {
  top: 1,
  bottom: 4,
  outerwear: 8,
  dress: 2,
  shoes: 99,
  accessory: 99,
};

export const DEFAULT_COLLECTIONS = [
  "Core Capsule",
  "College / Work",
  "Weekend",
  "Evening",
  "Travel",
];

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

export const COLOR_SEASONS: ColorSeason[] = [
  "Neutral / All",
  "Warm Autumn",
  "Warm Spring",
  "Cool Winter",
  "Cool Summer",
];

export const SILHOUETTES: { value: SilhouetteFit; label: string }[] = [
  { value: "oversized", label: "Oversized" },
  { value: "relaxed", label: "Relaxed" },
  { value: "tailored", label: "Tailored" },
  { value: "cropped", label: "Boxy / Cropped" },
];

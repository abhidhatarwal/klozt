import type {
  Outfit,
  PlannedLook,
  UserProfile,
  WardrobeItem,
  WearLog,
  WishlistItem,
} from "./types";
import { DEFAULT_COLLECTIONS } from "./types";

export const DEFAULT_PROFILE: UserProfile = {
  name: "",
  city: "Mumbai",
  currency: "INR",
  tempUnit: "C",
  preferredVibes: ["minimal"],
  theme: "light",
  colorSeason: "Neutral / All",
  silhouette: "relaxed",
  autoLaundryPrompt: false,
  customCollections: DEFAULT_COLLECTIONS,
  onboardingDone: false,
};

export const EMPTY_ITEMS: WardrobeItem[] = [];
export const EMPTY_OUTFITS: Outfit[] = [];
export const EMPTY_WEAR_LOGS: WearLog[] = [];
export const EMPTY_PLANNED: PlannedLook[] = [];
export const EMPTY_WISHLIST: WishlistItem[] = [];

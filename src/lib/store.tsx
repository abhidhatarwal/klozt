"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { idbGet, idbSet } from "./db";
import {
  DEFAULT_PROFILE,
  STARTER_ITEMS,
  STARTER_OUTFITS,
  STARTER_PLANNED,
  STARTER_WEAR_LOGS,
  STARTER_WISHLIST,
} from "./seed";
import {
  DEFAULT_LAUNDRY_LIMIT,
  type ItemStatus,
  type Outfit,
  type PackingList,
  type PlannedLook,
  type StyleFeedback,
  type UserProfile,
  type WardrobeItem,
  type WeatherData,
  type WearLog,
  type WishlistItem,
} from "./types";
import { nextItemCode, todayKey } from "./utils";

const LEGACY_STORAGE_KEY = "klozt_wardrobe_state_v1";
const IDB_KEY = "klozt_state_v2";

interface PersistedState {
  items: WardrobeItem[];
  outfits: Outfit[];
  wearLogs: WearLog[];
  plannedLooks: PlannedLook[];
  packingLists: PackingList[];
  wishlist: WishlistItem[];
  feedback: StyleFeedback[];
  profile: UserProfile;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone?: "dark" | "volt";
}

interface WardrobeContextValue {
  hydrated: boolean;
  items: WardrobeItem[];
  outfits: Outfit[];
  wearLogs: WearLog[];
  plannedLooks: PlannedLook[];
  packingLists: PackingList[];
  wishlist: WishlistItem[];
  feedback: StyleFeedback[];
  profile: UserProfile;
  weather: WeatherData | null;
  weatherLoading: boolean;
  toast: ToastMessage | null;
  showToast: (text: string, tone?: "dark" | "volt") => void;
  addItem: (
    data: Omit<WardrobeItem, "id" | "code" | "wearCount" | "lastWornAt" | "createdAt">
  ) => WardrobeItem;
  addItemsBulk: (
    list: Omit<WardrobeItem, "id" | "code" | "wearCount" | "lastWornAt" | "createdAt">[]
  ) => WardrobeItem[];
  updateItem: (id: string, patch: Partial<WardrobeItem>) => void;
  deleteItem: (id: string) => void;
  setItemStatus: (id: string, status: ItemStatus) => void;
  bulkSetStatus: (ids: string[], status: ItemStatus) => void;
  toggleItemFavorite: (id: string) => void;
  logWearItem: (id: string) => void;
  saveOutfit: (
    data: Omit<Outfit, "id" | "createdAt" | "wearCount" | "favorite">
  ) => Outfit;
  updateOutfit: (id: string, patch: Partial<Outfit>) => void;
  deleteOutfit: (id: string) => void;
  logWearOutfit: (outfit: {
    outfitId?: string | null;
    outfitName: string;
    itemIds: string[];
    note?: string;
    selfieUrl?: string;
    date?: string;
  }) => void;
  addPlannedLook: (data: Omit<PlannedLook, "id">) => PlannedLook;
  deletePlannedLook: (id: string) => void;
  addPackingList: (data: Omit<PackingList, "id" | "createdAt">) => PackingList;
  togglePackingItem: (listId: string, itemId: string) => void;
  deletePackingList: (id: string) => void;
  addWishlistItem: (data: Omit<WishlistItem, "id" | "createdAt">) => WishlistItem;
  deleteWishlistItem: (id: string) => void;
  recordFeedback: (data: Omit<StyleFeedback, "id" | "createdAt">) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  hydrateFromCloud: (data: Partial<PersistedState>) => void;
  refreshWeather: (cityOverride?: string) => Promise<void>;
  resetToStarter: () => void;
  clearAllData: () => void;
}

const WardrobeContext = createContext<WardrobeContextValue | null>(null);

export function WardrobeProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [items, setItems] = useState<WardrobeItem[]>(STARTER_ITEMS);
  const [outfits, setOutfits] = useState<Outfit[]>(STARTER_OUTFITS);
  const [wearLogs, setWearLogs] = useState<WearLog[]>(STARTER_WEAR_LOGS);
  const [plannedLooks, setPlannedLooks] = useState<PlannedLook[]>(STARTER_PLANNED);
  const [packingLists, setPackingLists] = useState<PackingList[]>([]);
  const [wishlist, setWishlist] = useState<WishlistItem[]>(STARTER_WISHLIST);
  const [feedback, setFeedback] = useState<StyleFeedback[]>([]);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Hydrate from IndexedDB, migrating legacy localStorage seamlessly
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const stored = await idbGet<Partial<PersistedState>>(IDB_KEY);
        if (stored && active) {
          if (Array.isArray(stored.items)) setItems(stored.items);
          if (Array.isArray(stored.outfits)) setOutfits(stored.outfits);
          if (Array.isArray(stored.wearLogs)) setWearLogs(stored.wearLogs);
          if (Array.isArray(stored.plannedLooks)) setPlannedLooks(stored.plannedLooks);
          if (Array.isArray(stored.packingLists)) setPackingLists(stored.packingLists);
          if (Array.isArray(stored.wishlist)) setWishlist(stored.wishlist);
          if (Array.isArray(stored.feedback)) setFeedback(stored.feedback);
          if (stored.profile) setProfile({ ...DEFAULT_PROFILE, ...stored.profile });
        } else {
          const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
          if (raw && active) {
            const parsed = JSON.parse(raw) as Partial<PersistedState>;
            if (Array.isArray(parsed.items)) setItems(parsed.items);
            if (Array.isArray(parsed.outfits)) setOutfits(parsed.outfits);
            if (Array.isArray(parsed.wearLogs)) setWearLogs(parsed.wearLogs);
            if (parsed.profile) setProfile({ ...DEFAULT_PROFILE, ...parsed.profile });
          }
        }
      } catch {
        // Keep defaults gracefully
      } finally {
        if (active) setHydrated(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Persist to IndexedDB whenever state updates
  useEffect(() => {
    if (!hydrated) return;
    const payload: PersistedState = {
      items,
      outfits,
      wearLogs,
      plannedLooks,
      packingLists,
      wishlist,
      feedback,
      profile,
    };
    void idbSet(IDB_KEY, payload);
  }, [
    hydrated,
    items,
    outfits,
    wearLogs,
    plannedLooks,
    packingLists,
    wishlist,
    feedback,
    profile,
  ]);

  // Apply light/dark theme attribute to <html>
  useEffect(() => {
    if (!hydrated) return;
    const theme = profile.theme ?? "light";
    document.documentElement.setAttribute("data-theme", theme);
  }, [hydrated, profile.theme]);

  // Register lightweight offline service worker for PWA
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  const showToast = useCallback((text: string, tone: "dark" | "volt" = "dark") => {
    const id = String(Date.now() + Math.random());
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3000);
  }, []);

  const refreshWeather = useCallback(
    async (cityOverride?: string) => {
      const target = (cityOverride ?? profile.city) || "Tokyo";
      setWeatherLoading(true);
      try {
        const res = await fetch(`/api/weather?city=${encodeURIComponent(target)}`);
        if (res.ok) {
          const data = (await res.json()) as WeatherData;
          setWeather(data);
        }
      } catch {
        // Keep previous weather silently
      } finally {
        setWeatherLoading(false);
      }
    },
    [profile.city]
  );

  useEffect(() => {
    if (!hydrated) return;
    refreshWeather(profile.city);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, profile.city]);

  const addItem = useCallback(
    (
      data: Omit<WardrobeItem, "id" | "code" | "wearCount" | "lastWornAt" | "createdAt">
    ) => {
      const newItem: WardrobeItem = {
        ...data,
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        code: nextItemCode(items.length),
        wearCount: 0,
        wearsSinceWash: 0,
        maxWearsBeforeLaundry:
          data.maxWearsBeforeLaundry ?? DEFAULT_LAUNDRY_LIMIT[data.category] ?? 3,
        lastWornAt: null,
        createdAt: new Date().toISOString(),
      };
      setItems((prev) => [newItem, ...prev]);
      showToast(`Added "${newItem.name}" to closet`, "volt");
      return newItem;
    },
    [items.length, showToast]
  );

  const addItemsBulk = useCallback(
    (
      list: Omit<WardrobeItem, "id" | "code" | "wearCount" | "lastWornAt" | "createdAt">[]
    ) => {
      const now = new Date().toISOString();
      const created: WardrobeItem[] = list.map((data, idx) => ({
        ...data,
        id: `item-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        code: nextItemCode(items.length + idx),
        wearCount: 0,
        wearsSinceWash: 0,
        maxWearsBeforeLaundry:
          data.maxWearsBeforeLaundry ?? DEFAULT_LAUNDRY_LIMIT[data.category] ?? 3,
        lastWornAt: null,
        createdAt: now,
      }));
      setItems((prev) => [...created, ...prev]);
      showToast(`Added ${created.length} pieces to closet`, "volt");
      return created;
    },
    [items.length, showToast]
  );

  const updateItem = useCallback(
    (id: string, patch: Partial<WardrobeItem>) => {
      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const next = { ...item, ...patch };
          if (patch.status === "clean") next.wearsSinceWash = 0;
          return next;
        })
      );
    },
    []
  );

  const deleteItem = useCallback(
    (id: string) => {
      setItems((prev) => prev.filter((item) => item.id !== id));
      setOutfits((prev) =>
        prev
          .map((o) => ({ ...o, itemIds: o.itemIds.filter((x) => x !== id) }))
          .filter((o) => o.itemIds.length >= 2)
      );
      showToast("Removed piece from closet");
    },
    [showToast]
  );

  const setItemStatus = useCallback(
    (id: string, status: ItemStatus) => {
      setItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                status,
                wearsSinceWash: status === "clean" ? 0 : item.wearsSinceWash,
              }
            : item
        )
      );
      const label =
        status === "clean"
          ? "Marked clean"
          : status === "laundry"
            ? "Tossed in laundry"
            : "Sent to dry clean";
      showToast(label);
    },
    [showToast]
  );

  const bulkSetStatus = useCallback(
    (ids: string[], status: ItemStatus) => {
      const idSet = new Set(ids);
      setItems((prev) =>
        prev.map((item) =>
          idSet.has(item.id)
            ? {
                ...item,
                status,
                wearsSinceWash: status === "clean" ? 0 : item.wearsSinceWash,
              }
            : item
        )
      );
      showToast(`Updated ${ids.length} pieces`);
    },
    [showToast]
  );

  const toggleItemFavorite = useCallback((id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, favorite: !item.favorite } : item
      )
    );
  }, []);

  const logWearItem = useCallback(
    (id: string) => {
      const target = items.find((i) => i.id === id);
      if (!target) return;
      const nowIso = new Date().toISOString();
      const limit =
        target.maxWearsBeforeLaundry ?? DEFAULT_LAUNDRY_LIMIT[target.category] ?? 3;
      const nextSinceWash = (target.wearsSinceWash ?? 0) + 1;
      const needsWash =
        (profile.autoLaundryPrompt ?? true) && nextSinceWash >= limit && limit < 50;

      setItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                wearCount: item.wearCount + 1,
                wearsSinceWash: nextSinceWash,
                lastWornAt: nowIso,
                status: needsWash ? "laundry" : item.status,
              }
            : item
        )
      );
      setWearLogs((prev) => [
        {
          id: `log-${Date.now()}`,
          date: todayKey(),
          outfitId: null,
          outfitName: target.name,
          itemIds: [id],
          weatherTemp: weather?.tempC,
        },
        ...prev,
      ]);
      showToast(
        needsWash
          ? `Logged wear · ${target.name} moved to laundry`
          : `Logged +1 wear on ${target.name}`,
        "volt"
      );
    },
    [items, profile.autoLaundryPrompt, showToast, weather?.tempC]
  );

  const saveOutfit = useCallback(
    (data: Omit<Outfit, "id" | "createdAt" | "wearCount" | "favorite">) => {
      const created: Outfit = {
        ...data,
        id: `outfit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        favorite: true,
        wearCount: 0,
        createdAt: new Date().toISOString(),
      };
      setOutfits((prev) => [created, ...prev]);
      showToast(`Saved "${created.name}"`, "volt");
      return created;
    },
    [showToast]
  );

  const updateOutfit = useCallback((id: string, patch: Partial<Outfit>) => {
    setOutfits((prev) =>
      prev.map((o) => (o.id === id ? { ...o, ...patch } : o))
    );
  }, []);

  const deleteOutfit = useCallback(
    (id: string) => {
      setOutfits((prev) => prev.filter((o) => o.id !== id));
      showToast("Deleted saved look");
    },
    [showToast]
  );

  const logWearOutfit = useCallback(
    ({
      outfitId = null,
      outfitName,
      itemIds,
      note,
      selfieUrl,
      date,
    }: {
      outfitId?: string | null;
      outfitName: string;
      itemIds: string[];
      note?: string;
      selfieUrl?: string;
      date?: string;
    }) => {
      const idSet = new Set(itemIds);
      const nowIso = new Date().toISOString();
      let movedToLaundry = 0;

      setItems((prev) =>
        prev.map((item) => {
          if (!idSet.has(item.id)) return item;
          const limit =
            item.maxWearsBeforeLaundry ?? DEFAULT_LAUNDRY_LIMIT[item.category] ?? 3;
          const nextSinceWash = (item.wearsSinceWash ?? 0) + 1;
          const needsWash =
            (profile.autoLaundryPrompt ?? true) && nextSinceWash >= limit && limit < 50;
          if (needsWash && item.status === "clean") movedToLaundry++;
          return {
            ...item,
            wearCount: item.wearCount + 1,
            wearsSinceWash: nextSinceWash,
            lastWornAt: nowIso,
            status: needsWash ? "laundry" : item.status,
          };
        })
      );
      if (outfitId) {
        setOutfits((prev) =>
          prev.map((o) =>
            o.id === outfitId ? { ...o, wearCount: o.wearCount + 1 } : o
          )
        );
      }
      setWearLogs((prev) => [
        {
          id: `log-${Date.now()}`,
          date: date || todayKey(),
          outfitId,
          outfitName,
          itemIds,
          weatherTemp: weather?.tempC,
          note,
          selfieUrl,
        },
        ...prev,
      ]);
      showToast(
        movedToLaundry > 0
          ? `Wearing "${outfitName}" · ${movedToLaundry} queued for laundry`
          : `Wearing "${outfitName}" today ✦`,
        "volt"
      );
    },
    [profile.autoLaundryPrompt, showToast, weather?.tempC]
  );

  const addPlannedLook = useCallback(
    (data: Omit<PlannedLook, "id">) => {
      const created: PlannedLook = {
        ...data,
        id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      setPlannedLooks((prev) => [...prev, created].sort((a, b) => a.date.localeCompare(b.date)));
      showToast(`Planned "${created.outfitName}" for ${created.date}`, "volt");
      return created;
    },
    [showToast]
  );

  const deletePlannedLook = useCallback(
    (id: string) => {
      setPlannedLooks((prev) => prev.filter((p) => p.id !== id));
      showToast("Removed planned look");
    },
    [showToast]
  );

  const addPackingList = useCallback(
    (data: Omit<PackingList, "id" | "createdAt">) => {
      const created: PackingList = {
        ...data,
        id: `trip-${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      setPackingLists((prev) => [created, ...prev]);
      showToast(`Created packing list for ${created.destination}`, "volt");
      return created;
    },
    [showToast]
  );

  const togglePackingItem = useCallback((listId: string, itemId: string) => {
    setPackingLists((prev) =>
      prev.map((list) =>
        list.id !== listId
          ? list
          : {
              ...list,
              items: list.items.map((pi) =>
                pi.itemId === itemId ? { ...pi, packed: !pi.packed } : pi
              ),
            }
      )
    );
  }, []);

  const deletePackingList = useCallback(
    (id: string) => {
      setPackingLists((prev) => prev.filter((p) => p.id !== id));
      showToast("Deleted packing list");
    },
    [showToast]
  );

  const addWishlistItem = useCallback(
    (data: Omit<WishlistItem, "id" | "createdAt">) => {
      const created: WishlistItem = {
        ...data,
        id: `wish-${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      setWishlist((prev) => [created, ...prev]);
      showToast(`Saved "${created.name}" to wishlist`, "volt");
      return created;
    },
    [showToast]
  );

  const deleteWishlistItem = useCallback(
    (id: string) => {
      setWishlist((prev) => prev.filter((w) => w.id !== id));
      showToast("Removed from wishlist");
    },
    [showToast]
  );

  const recordFeedback = useCallback(
    (data: Omit<StyleFeedback, "id" | "createdAt">) => {
      const entry: StyleFeedback = {
        ...data,
        id: `fb-${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      setFeedback((prev) => [entry, ...prev].slice(0, 100));
    },
    []
  );

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setProfile((prev) => ({ ...prev, ...patch }));
  }, []);

  const hydrateFromCloud = useCallback((data: Partial<PersistedState>) => {
    if (data.profile) setProfile((prev) => ({ ...prev, ...data.profile }));
    if (Array.isArray(data.items) && data.items.length) setItems(data.items);
    if (Array.isArray(data.outfits) && data.outfits.length) setOutfits(data.outfits);
    if (Array.isArray(data.wearLogs) && data.wearLogs.length) setWearLogs(data.wearLogs);
    if (Array.isArray(data.plannedLooks) && data.plannedLooks.length) setPlannedLooks(data.plannedLooks);
    if (Array.isArray(data.packingLists) && data.packingLists.length) setPackingLists(data.packingLists);
    if (Array.isArray(data.wishlist) && data.wishlist.length) setWishlist(data.wishlist);
    if (Array.isArray(data.feedback) && data.feedback.length) setFeedback(data.feedback);
  }, []);

  const resetToStarter = useCallback(() => {
    setItems(STARTER_ITEMS);
    setOutfits(STARTER_OUTFITS);
    setWearLogs(STARTER_WEAR_LOGS);
    setPlannedLooks(STARTER_PLANNED);
    setPackingLists([]);
    setWishlist(STARTER_WISHLIST);
    setFeedback([]);
    setProfile(DEFAULT_PROFILE);
    showToast("Restored starter capsule", "volt");
  }, [showToast]);

  const clearAllData = useCallback(() => {
    setItems([]);
    setOutfits([]);
    setWearLogs([]);
    setPlannedLooks([]);
    setPackingLists([]);
    setWishlist([]);
    setFeedback([]);
    showToast("Cleared wardrobe data");
  }, [showToast]);

  const value = useMemo<WardrobeContextValue>(
    () => ({
      hydrated,
      items,
      outfits,
      wearLogs,
      plannedLooks,
      packingLists,
      wishlist,
      feedback,
      profile,
      weather,
      weatherLoading,
      toast,
      showToast,
      addItem,
      addItemsBulk,
      updateItem,
      deleteItem,
      setItemStatus,
      bulkSetStatus,
      toggleItemFavorite,
      logWearItem,
      saveOutfit,
      updateOutfit,
      deleteOutfit,
      logWearOutfit,
      addPlannedLook,
      deletePlannedLook,
      addPackingList,
      togglePackingItem,
      deletePackingList,
      addWishlistItem,
      deleteWishlistItem,
      recordFeedback,
      updateProfile,
      hydrateFromCloud,
      refreshWeather,
      resetToStarter,
      clearAllData,
    }),
    [
      hydrated,
      items,
      outfits,
      wearLogs,
      plannedLooks,
      packingLists,
      wishlist,
      feedback,
      profile,
      weather,
      weatherLoading,
      toast,
      showToast,
      addItem,
      addItemsBulk,
      updateItem,
      deleteItem,
      setItemStatus,
      bulkSetStatus,
      toggleItemFavorite,
      logWearItem,
      saveOutfit,
      updateOutfit,
      deleteOutfit,
      logWearOutfit,
      addPlannedLook,
      deletePlannedLook,
      addPackingList,
      togglePackingItem,
      deletePackingList,
      addWishlistItem,
      deleteWishlistItem,
      recordFeedback,
      updateProfile,
      hydrateFromCloud,
      refreshWeather,
      resetToStarter,
      clearAllData,
    ]
  );

  return (
    <WardrobeContext.Provider value={value}>{children}</WardrobeContext.Provider>
  );
}

export function useWardrobe() {
  const ctx = useContext(WardrobeContext);
  if (!ctx) throw new Error("useWardrobe must be used inside WardrobeProvider");
  return ctx;
}

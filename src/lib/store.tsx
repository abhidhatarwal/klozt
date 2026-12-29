"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  DEFAULT_PROFILE,
  STARTER_ITEMS,
  STARTER_OUTFITS,
  STARTER_WEAR_LOGS,
} from "./seed";
import type {
  ItemStatus,
  Outfit,
  UserProfile,
  WardrobeItem,
  WeatherData,
  WearLog,
} from "./types";
import { nextItemCode, todayKey } from "./utils";

const STORAGE_KEY = "klozt_wardrobe_state_v1";

interface PersistedState {
  items: WardrobeItem[];
  outfits: Outfit[];
  wearLogs: WearLog[];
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
  profile: UserProfile;
  weather: WeatherData | null;
  weatherLoading: boolean;
  toast: ToastMessage | null;
  showToast: (text: string, tone?: "dark" | "volt") => void;
  addItem: (
    data: Omit<WardrobeItem, "id" | "code" | "wearCount" | "lastWornAt" | "createdAt">
  ) => WardrobeItem;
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
  }) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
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
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Hydrate from localStorage safely
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        if (Array.isArray(parsed.items)) setItems(parsed.items);
        if (Array.isArray(parsed.outfits)) setOutfits(parsed.outfits);
        if (Array.isArray(parsed.wearLogs)) setWearLogs(parsed.wearLogs);
        if (parsed.profile) setProfile({ ...DEFAULT_PROFILE, ...parsed.profile });
      }
    } catch {
      // Ignore corrupt localStorage and keep starter capsule
    }
    setHydrated(true);
  }, []);

  // Persist changes
  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: PersistedState = { items, outfits, wearLogs, profile };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Storage quota fallback — avoid crashing UI
    }
  }, [hydrated, items, outfits, wearLogs, profile]);

  const showToast = useCallback((text: string, tone: "dark" | "volt" = "dark") => {
    const id = String(Date.now() + Math.random());
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 2800);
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
        lastWornAt: null,
        createdAt: new Date().toISOString(),
      };
      setItems((prev) => [newItem, ...prev]);
      showToast(`Added "${newItem.name}" to closet`, "volt");
      return newItem;
    },
    [items.length, showToast]
  );

  const updateItem = useCallback(
    (id: string, patch: Partial<WardrobeItem>) => {
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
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
        prev.map((item) => (item.id === id ? { ...item, status } : item))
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
        prev.map((item) => (idSet.has(item.id) ? { ...item, status } : item))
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
      setItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, wearCount: item.wearCount + 1, lastWornAt: nowIso }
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
      showToast(`Logged +1 wear on ${target.name}`, "volt");
    },
    [items, showToast, weather?.tempC]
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
    }: {
      outfitId?: string | null;
      outfitName: string;
      itemIds: string[];
      note?: string;
    }) => {
      const idSet = new Set(itemIds);
      const nowIso = new Date().toISOString();
      setItems((prev) =>
        prev.map((item) =>
          idSet.has(item.id)
            ? { ...item, wearCount: item.wearCount + 1, lastWornAt: nowIso }
            : item
        )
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
          date: todayKey(),
          outfitId,
          outfitName,
          itemIds,
          weatherTemp: weather?.tempC,
          note,
        },
        ...prev,
      ]);
      showToast(`Wearing "${outfitName}" today ✦`, "volt");
    },
    [showToast, weather?.tempC]
  );

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setProfile((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetToStarter = useCallback(() => {
    setItems(STARTER_ITEMS);
    setOutfits(STARTER_OUTFITS);
    setWearLogs(STARTER_WEAR_LOGS);
    setProfile(DEFAULT_PROFILE);
    showToast("Restored starter capsule", "volt");
  }, [showToast]);

  const clearAllData = useCallback(() => {
    setItems([]);
    setOutfits([]);
    setWearLogs([]);
    showToast("Cleared wardrobe data");
  }, [showToast]);

  const value = useMemo<WardrobeContextValue>(
    () => ({
      hydrated,
      items,
      outfits,
      wearLogs,
      profile,
      weather,
      weatherLoading,
      toast,
      showToast,
      addItem,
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
      updateProfile,
      refreshWeather,
      resetToStarter,
      clearAllData,
    }),
    [
      hydrated,
      items,
      outfits,
      wearLogs,
      profile,
      weather,
      weatherLoading,
      toast,
      showToast,
      addItem,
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
      updateProfile,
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

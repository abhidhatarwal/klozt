"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import { idbGet, idbSet } from "./db";
import { getSupabaseClient } from "./supabase/client";
import { deleteCloudRow, pullCloudState, pushCloudState } from "./supabase/sync";
import {
  DEFAULT_PROFILE,
  EMPTY_ITEMS,
  EMPTY_OUTFITS,
  EMPTY_PLANNED,
  EMPTY_WEAR_LOGS,
  EMPTY_WISHLIST,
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

// v3 starts clean with zero demo/sample clothes for real users
const IDB_KEY = "klozt_state_v3";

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
  user: User | null;
  syncing: boolean;
  lastSyncedAt: string | null;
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
  syncNow: () => Promise<void>;
  refreshWeather: (cityOverride?: string) => Promise<void>;
  clearAllData: () => void;
}

const WardrobeContext = createContext<WardrobeContextValue | null>(null);

export function WardrobeProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [items, setItems] = useState<WardrobeItem[]>(EMPTY_ITEMS);
  const [outfits, setOutfits] = useState<Outfit[]>(EMPTY_OUTFITS);
  const [wearLogs, setWearLogs] = useState<WearLog[]>(EMPTY_WEAR_LOGS);
  const [plannedLooks, setPlannedLooks] = useState<PlannedLook[]>(EMPTY_PLANNED);
  const [packingLists, setPackingLists] = useState<PackingList[]>([]);
  const [wishlist, setWishlist] = useState<WishlistItem[]>(EMPTY_WISHLIST);
  const [feedback, setFeedback] = useState<StyleFeedback[]>([]);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const pullDoneForUserRef = useRef<string | null>(null);
  const pushTimerRef = useRef<number | null>(null);
  const dirtyRef = useRef(false);
  const lastPullAtRef = useRef(0);
  const lastErrorToastAtRef = useRef(0);
  const applyingCloudRef = useRef(false);
  const skipNextPushRef = useRef(true);
  const [cloudReady, setCloudReady] = useState(false);

  const showToast = useCallback((text: string, tone: "dark" | "volt" = "dark") => {
    const id = String(Date.now() + Math.random());
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3000);
  }, []);

  const hydrateFromCloud = useCallback((data: Partial<PersistedState>) => {
    applyingCloudRef.current = true;
    skipNextPushRef.current = true;
    if (data.profile) {
      setProfile((prev) => ({ ...prev, ...data.profile, onboardingDone: true }));
    }
    if (Array.isArray(data.items)) {
      setItems((prev) => {
        if (!dirtyRef.current) return data.items!;
        const byId = new Map<string, WardrobeItem>();
        data.items!.forEach((it) => byId.set(it.id, it));
        prev.forEach((it) => {
          if (!byId.has(it.id)) byId.set(it.id, it);
        });
        return Array.from(byId.values()).sort((a, b) =>
          (b.createdAt || "").localeCompare(a.createdAt || "")
        );
      });
    }
    if (Array.isArray(data.outfits)) setOutfits(data.outfits);
    if (Array.isArray(data.wearLogs)) setWearLogs(data.wearLogs);
    if (Array.isArray(data.plannedLooks)) setPlannedLooks(data.plannedLooks);
    if (Array.isArray(data.packingLists)) setPackingLists(data.packingLists);
    if (Array.isArray(data.wishlist)) setWishlist(data.wishlist);
    if (Array.isArray(data.feedback)) setFeedback(data.feedback);
    window.setTimeout(() => {
      applyingCloudRef.current = false;
    }, 0);
  }, []);

  // 1. Hydrate from IndexedDB (clean slate for new users)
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
        }
      } catch {
        // Keep clean defaults
      } finally {
        if (active) setHydrated(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // 2. Listen to Supabase Auth session & auto-pull closet on sign-in
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    supabase.auth.getUser().then(({ data }) => setUser(data.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_ev, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (!nextUser) {
        pullDoneForUserRef.current = null;
        setCloudReady(false);
        dirtyRef.current = false;
        skipNextPushRef.current = true;
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const pullLatest = useCallback(
    async (force = false) => {
      if (!user) return;
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const now = Date.now();
      if (!force && now - lastPullAtRef.current < 8000) return;
      lastPullAtRef.current = now;

      setSyncing(true);
      try {
        const res = await pullCloudState(supabase, user.id);
        if (res.ok && res.data) {
          const hasCloudData =
            (res.data.items?.length ?? 0) > 0 ||
            (res.data.outfits?.length ?? 0) > 0 ||
            (res.data.wearLogs?.length ?? 0) > 0 ||
            Boolean(res.data.profile);
          const cloudMissingLocal =
            ((res.data.items?.length ?? 0) === 0 && items.length > 0) ||
            ((res.data.outfits?.length ?? 0) === 0 && outfits.length > 0);
          if (hasCloudData) {
            hydrateFromCloud(res.data);
            setLastSyncedAt(new Date().toISOString());
          }
          if (cloudMissingLocal) {
            // Device has local items not yet in cloud: push them automatically
            dirtyRef.current = true;
            skipNextPushRef.current = false;
          }
        } else if (!res.ok) {
          console.warn("[Klozt sync] pull failed:", res.error);
        }
      } finally {
        setSyncing(false);
        setCloudReady(true);
      }
    },
    [user, hydrateFromCloud, items.length, outfits.length]
  );

  useEffect(() => {
    if (!hydrated || !user) return;
    if (pullDoneForUserRef.current === user.id) return;
    pullDoneForUserRef.current = user.id;
    void pullLatest(true);
  }, [hydrated, user, pullLatest]);

  // 3. Persist locally to IndexedDB immediately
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

  // 4. Auto-push to Supabase (fast 600ms debounce) only AFTER initial pull completes
  const syncNow = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    dirtyRef.current = false;
    setSyncing(true);
    const res = await pushCloudState(supabase, user.id, {
      profile,
      items,
      outfits,
      wearLogs,
      plannedLooks,
      packingLists,
      wishlist,
      feedback,
    });
    setSyncing(false);
    if (res.ok) {
      setLastSyncedAt(new Date().toISOString());
      if (res.itemImageUpdates && Object.keys(res.itemImageUpdates).length > 0) {
        applyingCloudRef.current = true;
        setItems((prev) =>
          prev.map((it) =>
            res.itemImageUpdates?.[it.id]
              ? { ...it, imageUrl: res.itemImageUpdates[it.id] }
              : it
          )
        );
        window.setTimeout(() => {
          applyingCloudRef.current = false;
        }, 0);
      }
    } else {
      dirtyRef.current = true;
      console.warn("[Klozt sync] push failed:", res.error);
      const now = Date.now();
      if (now - lastErrorToastAtRef.current > 15_000) {
        lastErrorToastAtRef.current = now;
        showToast("Sync paused. Check connection and try again.");
      }
    }
  }, [
    user,
    profile,
    items,
    outfits,
    wearLogs,
    plannedLooks,
    packingLists,
    wishlist,
    feedback,
    showToast,
  ]);

  useEffect(() => {
    if (!hydrated || !user || !cloudReady) return;
    if (applyingCloudRef.current) return;
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }
    dirtyRef.current = true;
    if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
    pushTimerRef.current = window.setTimeout(() => {
      void syncNow();
    }, 600);
    return () => {
      if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
    };
  }, [
    hydrated,
    user,
    cloudReady,
    items,
    outfits,
    wearLogs,
    plannedLooks,
    packingLists,
    wishlist,
    feedback,
    profile,
    syncNow,
  ]);

  // Auto-sync on reconnect, tab focus, visibility return, or page hide
  useEffect(() => {
    if (!hydrated || !user || !cloudReady) return;
    const handleOnline = () => {
      if (dirtyRef.current) void syncNow();
      else void pullLatest(true);
    };
    const handleFocus = () => {
      if (!dirtyRef.current) void pullLatest(false);
    };
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (dirtyRef.current) void syncNow();
      } else if (document.visibilityState === "visible") {
        if (dirtyRef.current) void syncNow();
        else void pullLatest(false);
      }
    };
    const handlePageHide = () => {
      if (dirtyRef.current) void syncNow();
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("pagehide", handlePageHide);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("pagehide", handlePageHide);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [hydrated, user, cloudReady, syncNow, pullLatest]);

  // Apply light/dark theme
  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.setAttribute("data-theme", profile.theme ?? "light");
  }, [hydrated, profile.theme]);

  // Register lightweight PWA service worker
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  const refreshWeather = useCallback(
    async (cityOverride?: string) => {
      const target = (cityOverride ?? profile.city) || "Mumbai";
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

  const updateItem = useCallback((id: string, patch: Partial<WardrobeItem>) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next = { ...item, ...patch };
        if (patch.status === "clean") next.wearsSinceWash = 0;
        return next;
      })
    );
  }, []);

  const deleteItem = useCallback(
    (id: string) => {
      setItems((prev) => prev.filter((item) => item.id !== id));
      setOutfits((prev) =>
        prev
          .map((o) => ({ ...o, itemIds: o.itemIds.filter((x) => x !== id) }))
          .filter((o) => o.itemIds.length >= 2)
      );
      const sb = getSupabaseClient();
      if (sb && user) void deleteCloudRow(sb, "wardrobe_items", id);
      showToast("Removed piece from closet");
    },
    [showToast, user]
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
      showToast(
        status === "clean"
          ? "Marked clean"
          : status === "laundry"
            ? "Tossed in laundry"
            : "Sent to dry clean"
      );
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
      const needsWash = false;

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
    setOutfits((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  }, []);

  const deleteOutfit = useCallback(
    (id: string) => {
      setOutfits((prev) => prev.filter((o) => o.id !== id));
      const sb = getSupabaseClient();
      if (sb && user) void deleteCloudRow(sb, "outfits", id);
      showToast("Deleted saved look");
    },
    [showToast, user]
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
          const needsWash = false;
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
          prev.map((o) => (o.id === outfitId ? { ...o, wearCount: o.wearCount + 1 } : o))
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
      setPlannedLooks((prev) =>
        [...prev, created].sort((a, b) => a.date.localeCompare(b.date))
      );
      showToast(`Planned "${created.outfitName}" for ${created.date}`, "volt");
      return created;
    },
    [showToast]
  );

  const deletePlannedLook = useCallback(
    (id: string) => {
      setPlannedLooks((prev) => prev.filter((p) => p.id !== id));
      const sb = getSupabaseClient();
      if (sb && user) void deleteCloudRow(sb, "planned_looks", id);
      showToast("Removed planned look");
    },
    [showToast, user]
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
      const sb = getSupabaseClient();
      if (sb && user) void deleteCloudRow(sb, "packing_lists", id);
      showToast("Deleted packing list");
    },
    [showToast, user]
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
      const sb = getSupabaseClient();
      if (sb && user) void deleteCloudRow(sb, "wishlist_items", id);
      showToast("Removed from wishlist");
    },
    [showToast, user]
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

  const clearAllData = useCallback(() => {
    setItems([]);
    setOutfits([]);
    setWearLogs([]);
    setPlannedLooks([]);
    setPackingLists([]);
    setWishlist([]);
    setFeedback([]);
    showToast("Cleared local wardrobe data");
  }, [showToast]);

  const value = useMemo<WardrobeContextValue>(
    () => ({
      hydrated,
      user,
      syncing,
      lastSyncedAt,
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
      syncNow,
      refreshWeather,
      clearAllData,
    }),
    [
      hydrated,
      user,
      syncing,
      lastSyncedAt,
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
      syncNow,
      refreshWeather,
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

"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { colorDistance, isNeutralColor } from "./stylist-engine";
import type { Occasion, Outfit, WardrobeItem } from "./types";

export interface FriendProfile {
  id: string;
  name: string;
  username: string;
  city: string;
  preferredVibes: string[];
  colorSeason: string;
}

export interface FriendshipRecord {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: "pending" | "accepted" | "declined";
  createdAt: string;
  other: FriendProfile;
}

export interface SharedItemSnapshot {
  name: string;
  subcategory: string;
  primaryColor: string;
  colorHex: string;
  imageUrl: string;
}

export interface SharedOutfitRecord {
  id: string;
  senderId: string;
  recipientId: string;
  outfitName: string;
  occasion: string;
  message: string;
  palette: string[];
  itemsSnapshot: SharedItemSnapshot[];
  reaction: "fire" | "heart" | "clean" | null;
  createdAt: string;
  otherName?: string;
  otherUsername?: string;
}

export function sanitizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 24);
}

export async function searchUsersByUsername(
  supabase: SupabaseClient,
  query: string,
  myId: string
): Promise<FriendProfile[]> {
  const clean = sanitizeUsername(query);
  if (clean.length < 2) return [];
  const { data, error } = await supabase
    .from("profiles")
    .select("id, name, username, city, preferred_vibes, color_season")
    .neq("id", myId)
    .not("username", "is", null)
    .ilike("username", `%${clean}%`)
    .limit(12);
  if (error || !data) return [];
  return data.map((r) => ({
    id: r.id,
    name: r.name || r.username,
    username: r.username,
    city: r.city || "",
    preferredVibes: r.preferred_vibes ?? [],
    colorSeason: r.color_season ?? "Neutral / All",
  }));
}

export async function fetchFriendships(
  supabase: SupabaseClient,
  myId: string
): Promise<FriendshipRecord[]> {
  const { data, error } = await supabase
    .from("friendships")
    .select("id, requester_id, addressee_id, status, created_at")
    .or(`requester_id.eq.${myId},addressee_id.eq.${myId}`)
    .order("created_at", { ascending: false });
  if (error || !data?.length) return [];

  const otherIds = Array.from(
    new Set(
      data.map((f) => (f.requester_id === myId ? f.addressee_id : f.requester_id))
    )
  );
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, name, username, city, preferred_vibes, color_season")
    .in("id", otherIds);

  const profMap = new Map<string, FriendProfile>();
  for (const r of profiles ?? []) {
    profMap.set(r.id, {
      id: r.id,
      name: r.name || r.username || "Friend",
      username: r.username || "user",
      city: r.city || "",
      preferredVibes: r.preferred_vibes ?? [],
      colorSeason: r.color_season ?? "Neutral / All",
    });
  }

  return data.map((f) => {
    const otherId = f.requester_id === myId ? f.addressee_id : f.requester_id;
    return {
      id: f.id,
      requesterId: f.requester_id,
      addresseeId: f.addressee_id,
      status: f.status,
      createdAt: f.created_at,
      other: profMap.get(otherId) ?? {
        id: otherId,
        name: "Friend",
        username: "user",
        city: "",
        preferredVibes: [],
        colorSeason: "Neutral / All",
      },
    };
  });
}

export async function sendFriendRequest(
  supabase: SupabaseClient,
  myId: string,
  targetId: string
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.from("friendships").insert({
    requester_id: myId,
    addressee_id: targetId,
    status: "pending",
  });
  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "Request already sent or you're already friends." };
    }
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function respondFriendRequest(
  supabase: SupabaseClient,
  friendshipId: string,
  status: "accepted" | "declined"
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase
    .from("friendships")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", friendshipId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function removeFriendship(
  supabase: SupabaseClient,
  friendshipId: string
): Promise<void> {
  await supabase.from("friendships").delete().eq("id", friendshipId);
}

/**
 * Uploads small snapshot thumbnail if dataURL so friends can view shared looks cleanly.
 */
async function prepareSharedSnapshot(
  supabase: SupabaseClient,
  myId: string,
  items: WardrobeItem[]
): Promise<SharedItemSnapshot[]> {
  const snaps: SharedItemSnapshot[] = [];
  for (const it of items.slice(0, 5)) {
    let url = it.imageUrl;
    if (url.startsWith("data:image/")) {
      try {
        const [meta, b64] = url.split(",");
        const mime = meta.match(/data:(.*?);base64/)?.[1] || "image/webp";
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const blob = new Blob([bytes], { type: mime });
        const path = `${myId}/shared/${it.id}.webp`;
        await supabase.storage
          .from("wardrobe-images")
          .upload(path, blob, { upsert: true, contentType: mime });
        const { data } = await supabase.storage
          .from("wardrobe-images")
          .createSignedUrl(path, 60 * 60 * 24 * 365);
        if (data?.signedUrl) url = data.signedUrl;
      } catch {
        // Keep inline snapshot gracefully
      }
    }
    snaps.push({
      name: it.name,
      subcategory: it.subcategory,
      primaryColor: it.primaryColor,
      colorHex: it.colorHex,
      imageUrl: url,
    });
  }
  return snaps;
}

export async function shareOutfitToFriend(
  supabase: SupabaseClient,
  myId: string,
  recipientId: string,
  outfit: Outfit,
  allItems: WardrobeItem[],
  message: string
): Promise<{ ok: boolean; error?: string }> {
  const outfitItems = outfit.itemIds
    .map((id) => allItems.find((i) => i.id === id))
    .filter((x): x is WardrobeItem => Boolean(x));
  if (!outfitItems.length) {
    return { ok: false, error: "Outfit has no items to share." };
  }
  const itemsSnapshot = await prepareSharedSnapshot(supabase, myId, outfitItems);
  const palette = outfitItems.map((i) => i.colorHex);

  const { error } = await supabase.from("shared_outfits").insert({
    sender_id: myId,
    recipient_id: recipientId,
    outfit_name: outfit.name,
    occasion: outfit.occasion,
    message: message.trim().slice(0, 160),
    palette,
    items_snapshot: itemsSnapshot,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function fetchSharedOutfits(
  supabase: SupabaseClient,
  myId: string
): Promise<SharedOutfitRecord[]> {
  const { data, error } = await supabase
    .from("shared_outfits")
    .select("*")
    .or(`sender_id.eq.${myId},recipient_id.eq.${myId}`)
    .order("created_at", { ascending: false })
    .limit(40);
  if (error || !data?.length) return [];

  const otherIds = Array.from(
    new Set(data.map((r) => (r.sender_id === myId ? r.recipient_id : r.sender_id)))
  );
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, name, username")
    .in("id", otherIds);
  const profMap = new Map(
    (profiles ?? []).map((p) => [p.id, { name: p.name, username: p.username }])
  );

  return data.map((r) => {
    const otherId = r.sender_id === myId ? r.recipient_id : r.sender_id;
    const prof = profMap.get(otherId);
    return {
      id: r.id,
      senderId: r.sender_id,
      recipientId: r.recipient_id,
      outfitName: r.outfit_name,
      occasion: r.occasion,
      message: r.message || "",
      palette: r.palette ?? [],
      itemsSnapshot: Array.isArray(r.items_snapshot) ? r.items_snapshot : [],
      reaction: r.reaction ?? null,
      createdAt: r.created_at,
      otherName: prof?.name || prof?.username || "Friend",
      otherUsername: prof?.username || "user",
    };
  });
}

export async function reactToSharedOutfit(
  supabase: SupabaseClient,
  sharedId: string,
  reaction: "fire" | "heart" | "clean"
): Promise<void> {
  await supabase
    .from("shared_outfits")
    .update({ reaction })
    .eq("id", sharedId);
}

/**
 * Matches YOUR closet pieces to coordinate with a friend's shared outfit palette & occasion!
 */
export function matchOutfitWithFriend(
  myItems: WardrobeItem[],
  friendPalette: string[],
  occasion: Occasion
): { matchedItems: WardrobeItem[]; score: number; reasoning: string } {
  const pool = myItems.filter((i) => !i.archived);
  const refColors = friendPalette.length ? friendPalette : ["#1A1A1C", "#EDE6D8"];

  const itemScore = (it: WardrobeItem): number => {
    let best = 0;
    for (const hex of refColors) {
      const dist = colorDistance(it.colorHex, hex);
      // Either close tonal match OR clean neutral pairing scores high
      if (dist < 65) best = Math.max(best, 22);
      else if (isNeutralColor(it.primaryColor, it.colorHex)) best = Math.max(best, 16);
      else best = Math.max(best, 10);
    }
    if (it.occasions.includes(occasion)) best += 8;
    if (it.favorite) best += 3;
    return best;
  };

  const pickBest = (cat: WardrobeItem["category"]) =>
    pool
      .filter((i) => i.category === cat)
      .sort((a, b) => itemScore(b) - itemScore(a))[0] ?? null;

  const chosen = [
    pickBest("outerwear"),
    pickBest("top"),
    pickBest("bottom"),
    pickBest("shoes"),
    pickBest("accessory"),
  ].filter((x): x is WardrobeItem => Boolean(x));

  const avg = chosen.length
    ? chosen.reduce((s, it) => s + itemScore(it), 0) / chosen.length
    : 15;
  const score = Math.min(98, Math.max(76, Math.round(62 + avg * 1.15)));

  const colorNames = chosen
    .slice(0, 3)
    .map((c) => c.primaryColor.toLowerCase())
    .join(", ");

  return {
    matchedItems: chosen,
    score,
    reasoning: chosen.length
      ? `Coordinates ${colorNames} tones with your friend's palette for a cohesive ${occasion} duo look.`
      : "Add a few pieces to unlock duo matching.",
  };
}

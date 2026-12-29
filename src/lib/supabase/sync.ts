"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Outfit,
  PackingList,
  PlannedLook,
  StyleFeedback,
  UserProfile,
  WardrobeItem,
  WearLog,
  WishlistItem,
} from "../types";

export interface KloztCloudState {
  profile: UserProfile;
  items: WardrobeItem[];
  outfits: Outfit[];
  wearLogs: WearLog[];
  plannedLooks: PlannedLook[];
  packingLists: PackingList[];
  wishlist: WishlistItem[];
  feedback: StyleFeedback[];
}

// In-memory cache so we never re-upload the exact same base64 photo on every state edit
const uploadedUrlCache = new Map<string, string>();

function dataUrlToBlob(dataUrl: string): Blob {
  const [meta, b64] = dataUrl.split(",");
  const mime = meta.match(/data:(.*?);base64/)?.[1] || "image/jpeg";
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function isMissingColumnError(message: string | undefined, column: string): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes(column.toLowerCase()) &&
    (lower.includes("does not exist") ||
      lower.includes("schema cache") ||
      lower.includes("could not find"))
  );
}

/**
 * Uploads a base64 data URL image to the private `wardrobe-images` bucket
 * under `<userId>/<path>.<ext>` and returns a 1-year signed URL.
 * Already-uploaded URLs are cached by fingerprint so they aren't re-uploaded.
 */
async function maybeUploadImage(
  supabase: SupabaseClient,
  userId: string,
  fileKey: string,
  url: string
): Promise<string> {
  if (!url || !url.startsWith("data:image/")) return url;
  const cacheKey = `${userId}:${fileKey}:${url.length}:${url.slice(-24)}`;
  const cached = uploadedUrlCache.get(cacheKey);
  if (cached) return cached;

  try {
    const blob = dataUrlToBlob(url);
    const ext =
      blob.type === "image/png"
        ? "png"
        : blob.type === "image/webp"
          ? "webp"
          : "jpg";
    const path = `${userId}/${fileKey}.${ext}`;
    const { error } = await supabase.storage
      .from("wardrobe-images")
      .upload(path, blob, { upsert: true, contentType: blob.type || "image/jpeg" });
    if (error) {
      console.warn("[Klozt sync] Storage upload failed:", error.message);
      return url;
    }
    const { data } = await supabase.storage
      .from("wardrobe-images")
      .createSignedUrl(path, 60 * 60 * 24 * 365);
    const finalUrl = data?.signedUrl || url;
    if (data?.signedUrl) {
      uploadedUrlCache.set(cacheKey, finalUrl);
    }
    return finalUrl;
  } catch (err) {
    console.warn("[Klozt sync] Storage upload error:", err);
    return url;
  }
}

export async function deleteCloudRow(
  supabase: SupabaseClient,
  table:
    | "wardrobe_items"
    | "outfits"
    | "wear_logs"
    | "planned_looks"
    | "packing_lists"
    | "wishlist_items"
    | "style_feedback",
  id: string
): Promise<void> {
  try {
    await supabase.from(table).delete().eq("id", id);
  } catch {
    // Non-fatal offline delete
  }
}

export async function pushCloudState(
  supabase: SupabaseClient,
  userId: string,
  state: KloztCloudState
): Promise<{ ok: boolean; error?: string; itemImageUpdates?: Record<string, string> }> {
  const errors: string[] = [];
  const itemImageUpdates: Record<string, string> = {};

  try {
    // 1. Profile (resilient if `username` column hasn't been migrated yet, and never blocks items!)
    const cleanUsername = state.profile.username
      ? state.profile.username.trim().toLowerCase().replace(/[^a-z0-9_]/g, "")
      : null;

    const baseProfileRow = {
      id: userId,
      name: state.profile.name,
      city: state.profile.city,
      currency: state.profile.currency,
      temp_unit: state.profile.tempUnit,
      preferred_vibes: state.profile.preferredVibes,
      theme: state.profile.theme ?? "light",
      color_season: state.profile.colorSeason ?? "Neutral / All",
      silhouette: state.profile.silhouette ?? "relaxed",
      auto_laundry_prompt: state.profile.autoLaundryPrompt ?? true,
      custom_collections: state.profile.customCollections ?? [],
      updated_at: new Date().toISOString(),
    };

    let { error: profileErr } = await supabase
      .from("profiles")
      .upsert({ ...baseProfileRow, username: cleanUsername || null });

    if (profileErr && isMissingColumnError(profileErr.message, "username")) {
      const retry = await supabase.from("profiles").upsert(baseProfileRow);
      profileErr = retry.error;
    }
    if (profileErr) {
      errors.push(`profiles: ${profileErr.message}`);
      console.warn("[Klozt sync] profiles upsert failed:", profileErr.message);
    }

    // 2. Items (upload data URL images to Storage first & track signed URLs)
    if (state.items.length > 0) {
      const itemRows = await Promise.all(
        state.items.map(async (it) => {
          const uploadedUrl = await maybeUploadImage(
            supabase,
            userId,
            `items/${it.id}`,
            it.imageUrl
          );
          if (uploadedUrl !== it.imageUrl && uploadedUrl.startsWith("http")) {
            itemImageUpdates[it.id] = uploadedUrl;
          }
          return {
            id: it.id,
            user_id: userId,
            code: it.code,
            name: it.name,
            image_url: uploadedUrl,
            category: it.category,
            subcategory: it.subcategory,
            primary_color: it.primaryColor,
            color_hex: it.colorHex,
            pattern: it.pattern,
            fabric: it.fabric,
            seasons: it.seasons,
            occasions: it.occasions,
            brand: it.brand,
            size: it.size,
            price: it.price,
            purchase_date: it.purchaseDate,
            status: it.status,
            wear_count: it.wearCount,
            wears_since_wash: it.wearsSinceWash ?? 0,
            max_wears_before_laundry: it.maxWearsBeforeLaundry ?? 3,
            care_notes: it.careNotes ?? "",
            collections: it.collections ?? [],
            lent_to: it.lentTo ?? null,
            lent_at: it.lentAt ?? null,
            archived: Boolean(it.archived),
            archive_reason: it.archiveReason ?? null,
            resale_price: it.resalePrice ?? 0,
            last_worn_at: it.lastWornAt,
            favorite: it.favorite,
            notes: it.notes,
            created_at: it.createdAt,
          };
        })
      );
      const { error } = await supabase.from("wardrobe_items").upsert(itemRows);
      if (error) {
        errors.push(`items: ${error.message}`);
        console.warn("[Klozt sync] wardrobe_items upsert failed:", error.message);
      }
    }

    // 3. Outfits
    if (state.outfits.length > 0) {
      const { error } = await supabase.from("outfits").upsert(
        state.outfits.map((o) => ({
          id: o.id,
          user_id: userId,
          name: o.name,
          item_ids: o.itemIds,
          occasion: o.occasion,
          vibe: o.vibe,
          season: o.season,
          ai_reasoning: o.aiReasoning,
          score: o.score,
          favorite: o.favorite,
          wear_count: o.wearCount,
          source: o.source,
          canvas: o.canvas ?? null,
          created_at: o.createdAt,
        }))
      );
      if (error) {
        errors.push(`outfits: ${error.message}`);
        console.warn("[Klozt sync] outfits upsert failed:", error.message);
      }
    }

    // 4. Wear Logs
    if (state.wearLogs.length > 0) {
      const logRows = await Promise.all(
        state.wearLogs.map(async (l) => ({
          id: l.id,
          user_id: userId,
          worn_date: l.date,
          outfit_id: l.outfitId,
          outfit_name: l.outfitName,
          item_ids: l.itemIds,
          weather_temp: l.weatherTemp ?? null,
          note: l.note ?? null,
          selfie_url: l.selfieUrl
            ? await maybeUploadImage(supabase, userId, `selfies/${l.id}`, l.selfieUrl)
            : null,
          rating: l.rating ?? null,
        }))
      );
      const { error } = await supabase.from("wear_logs").upsert(logRows);
      if (error) {
        errors.push(`wear_logs: ${error.message}`);
        console.warn("[Klozt sync] wear_logs upsert failed:", error.message);
      }
    }

    // 5. Planned Looks
    if (state.plannedLooks.length > 0) {
      const { error } = await supabase.from("planned_looks").upsert(
        state.plannedLooks.map((p) => ({
          id: p.id,
          user_id: userId,
          planned_date: p.date,
          event: p.event,
          outfit_name: p.outfitName,
          outfit_id: p.outfitId ?? null,
          item_ids: p.itemIds,
          note: p.note ?? null,
        }))
      );
      if (error) {
        errors.push(`planned_looks: ${error.message}`);
        console.warn("[Klozt sync] planned_looks upsert failed:", error.message);
      }
    }

    // 6. Packing Lists
    if (state.packingLists.length > 0) {
      const { error } = await supabase.from("packing_lists").upsert(
        state.packingLists.map((pl) => ({
          id: pl.id,
          user_id: userId,
          name: pl.name,
          destination: pl.destination,
          start_date: pl.startDate,
          end_date: pl.endDate,
          temp_c: pl.tempC,
          is_rainy: pl.isRainy,
          vibe: pl.vibe,
          items: pl.items,
          created_at: pl.createdAt,
        }))
      );
      if (error) {
        errors.push(`packing_lists: ${error.message}`);
        console.warn("[Klozt sync] packing_lists upsert failed:", error.message);
      }
    }

    // 7. Wishlist
    if (state.wishlist.length > 0) {
      const wishRows = await Promise.all(
        state.wishlist.map(async (w) => ({
          id: w.id,
          user_id: userId,
          name: w.name,
          image_url: await maybeUploadImage(supabase, userId, `wishlist/${w.id}`, w.imageUrl),
          category: w.category,
          primary_color: w.primaryColor,
          color_hex: w.colorHex,
          brand: w.brand,
          price: w.price,
          source_url: w.sourceUrl ?? null,
          compatibility_score: w.compatibilityScore,
          matching_item_ids: w.matchingItemIds,
          notes: w.notes,
          created_at: w.createdAt,
        }))
      );
      const { error } = await supabase.from("wishlist_items").upsert(wishRows);
      if (error) {
        errors.push(`wishlist: ${error.message}`);
        console.warn("[Klozt sync] wishlist_items upsert failed:", error.message);
      }
    }

    // 8. Style Feedback
    if (state.feedback.length > 0) {
      const { error } = await supabase.from("style_feedback").upsert(
        state.feedback.map((f) => ({
          id: f.id,
          user_id: userId,
          item_ids: f.itemIds,
          sentiment: f.sentiment,
          tag: f.tag ?? null,
          created_at: f.createdAt,
        }))
      );
      if (error) {
        errors.push(`feedback: ${error.message}`);
        console.warn("[Klozt sync] style_feedback upsert failed:", error.message);
      }
    }

    return {
      ok: errors.length === 0,
      error: errors.length ? errors.join(" | ") : undefined,
      itemImageUpdates,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Cloud sync failed",
    };
  }
}

export async function pullCloudState(
  supabase: SupabaseClient,
  userId: string
): Promise<{ ok: boolean; data?: Partial<KloztCloudState>; error?: string }> {
  try {
    const [
      profRes,
      itemsRes,
      outfitsRes,
      logsRes,
      plansRes,
      packRes,
      wishRes,
      fbRes,
    ] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      supabase.from("wardrobe_items").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
      supabase.from("outfits").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
      supabase.from("wear_logs").select("*").eq("user_id", userId).order("worn_date", { ascending: false }),
      supabase.from("planned_looks").select("*").eq("user_id", userId).order("planned_date", { ascending: true }),
      supabase.from("packing_lists").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
      supabase.from("wishlist_items").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
      supabase.from("style_feedback").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    ]);

    const firstErr =
      profRes.error ||
      itemsRes.error ||
      outfitsRes.error ||
      logsRes.error ||
      plansRes.error ||
      packRes.error ||
      wishRes.error ||
      fbRes.error;
    if (firstErr) return { ok: false, error: firstErr.message };

    const data: Partial<KloztCloudState> = {};

    if (profRes.data) {
      data.profile = {
        name: profRes.data.name,
        username: profRes.data.username ?? undefined,
        city: profRes.data.city,
        currency: profRes.data.currency,
        tempUnit: profRes.data.temp_unit,
        preferredVibes: profRes.data.preferred_vibes ?? ["minimal"],
        theme: profRes.data.theme ?? "light",
        colorSeason: profRes.data.color_season ?? "Neutral / All",
        silhouette: profRes.data.silhouette ?? "relaxed",
        autoLaundryPrompt: profRes.data.auto_laundry_prompt ?? true,
        customCollections: profRes.data.custom_collections ?? [],
      };
    }

    if (itemsRes.data?.length) {
      data.items = itemsRes.data.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        imageUrl: r.image_url,
        category: r.category,
        subcategory: r.subcategory,
        primaryColor: r.primary_color,
        colorHex: r.color_hex,
        pattern: r.pattern,
        fabric: r.fabric,
        seasons: r.seasons ?? ["all"],
        occasions: r.occasions ?? ["casual"],
        brand: r.brand,
        size: r.size,
        price: Number(r.price) || 0,
        purchaseDate: r.purchase_date ?? "",
        status: r.status,
        wearCount: Number(r.wear_count) || 0,
        wearsSinceWash: Number(r.wears_since_wash) || 0,
        maxWearsBeforeLaundry: Number(r.max_wears_before_laundry) || 3,
        careNotes: r.care_notes ?? "",
        collections: r.collections ?? [],
        lentTo: r.lent_to ?? null,
        lentAt: r.lent_at ?? null,
        archived: Boolean(r.archived),
        archiveReason: r.archive_reason ?? null,
        resalePrice: Number(r.resale_price) || 0,
        lastWornAt: r.last_worn_at ?? null,
        favorite: Boolean(r.favorite),
        notes: r.notes ?? "",
        createdAt: r.created_at,
      }));
    }

    if (outfitsRes.data?.length) {
      data.outfits = outfitsRes.data.map((r) => ({
        id: r.id,
        name: r.name,
        itemIds: r.item_ids ?? [],
        occasion: r.occasion,
        vibe: r.vibe,
        season: r.season,
        aiReasoning: r.ai_reasoning ?? "",
        score: Number(r.score) || 90,
        favorite: Boolean(r.favorite),
        wearCount: Number(r.wear_count) || 0,
        source: r.source,
        canvas: r.canvas ?? undefined,
        createdAt: r.created_at,
      }));
    }

    if (logsRes.data?.length) {
      data.wearLogs = logsRes.data.map((r) => ({
        id: r.id,
        date: r.worn_date,
        outfitId: r.outfit_id ?? null,
        outfitName: r.outfit_name,
        itemIds: r.item_ids ?? [],
        weatherTemp: r.weather_temp !== null ? Number(r.weather_temp) : undefined,
        note: r.note ?? undefined,
        selfieUrl: r.selfie_url ?? undefined,
        rating: r.rating ?? undefined,
      }));
    }

    if (plansRes.data?.length) {
      data.plannedLooks = plansRes.data.map((r) => ({
        id: r.id,
        date: r.planned_date,
        event: r.event,
        outfitName: r.outfit_name,
        outfitId: r.outfit_id ?? null,
        itemIds: r.item_ids ?? [],
        note: r.note ?? undefined,
      }));
    }

    if (packRes.data?.length) {
      data.packingLists = packRes.data.map((r) => ({
        id: r.id,
        name: r.name,
        destination: r.destination,
        startDate: r.start_date,
        endDate: r.end_date,
        tempC: Number(r.temp_c) || 20,
        isRainy: Boolean(r.is_rainy),
        vibe: r.vibe,
        items: r.items ?? [],
        createdAt: r.created_at,
      }));
    }

    if (wishRes.data?.length) {
      data.wishlist = wishRes.data.map((r) => ({
        id: r.id,
        name: r.name,
        imageUrl: r.image_url,
        category: r.category,
        primaryColor: r.primary_color,
        colorHex: r.color_hex,
        brand: r.brand,
        price: Number(r.price) || 0,
        sourceUrl: r.source_url ?? undefined,
        compatibilityScore: Number(r.compatibility_score) || 0,
        matchingItemIds: r.matching_item_ids ?? [],
        notes: r.notes ?? "",
        createdAt: r.created_at,
      }));
    }

    if (fbRes.data?.length) {
      data.feedback = fbRes.data.map((r) => ({
        id: r.id,
        itemIds: r.item_ids ?? [],
        sentiment: r.sentiment,
        tag: r.tag ?? undefined,
        createdAt: r.created_at,
      }));
    }

    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not load cloud data",
    };
  }
}

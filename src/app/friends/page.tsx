"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Flame,
  Heart,
  LogIn,
  Search,
  Send,
  Sparkles,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useWardrobe } from "@/lib/store";
import { getSupabaseClient } from "@/lib/supabase/client";
import {
  fetchFriendships,
  fetchSharedOutfits,
  matchOutfitWithFriend,
  reactToSharedOutfit,
  removeFriendship,
  respondFriendRequest,
  searchUsersByUsername,
  sendFriendRequest,
  shareOutfitToFriend,
  type FriendProfile,
  type FriendshipRecord,
  type SharedOutfitRecord,
} from "@/lib/friends";
import { OCCASIONS, type Occasion } from "@/lib/types";
import { cn } from "@/lib/utils";
import { OutfitCollage } from "@/components/OutfitCollage";
import { PageTransition, springSnappy } from "@/components/MotionPrimitives";

function FriendsInner() {
  const searchParams = useSearchParams();
  const { user, items, outfits, profile, showToast } = useWardrobe();

  const [tab, setTab] = useState<"friends" | "shared" | "match">(
    searchParams.get("share") ? "shared" : "friends"
  );
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<FriendProfile[]>([]);
  const [searching, setSearching] = useState(false);

  const [friendships, setFriendships] = useState<FriendshipRecord[]>([]);
  const [sharedOutfits, setSharedOutfits] = useState<SharedOutfitRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Share look state
  const [shareOutfitId, setShareOutfitId] = useState<string>(
    searchParams.get("share") || ""
  );
  const [shareFriendId, setShareFriendId] = useState<string>("");
  const [shareMessage, setShareMessage] = useState("");
  const [sendingShare, setSendingShare] = useState(false);

  // Duo match state
  const [matchSourceId, setMatchSourceId] = useState<string>("");
  const [matchOccasion, setMatchOccasion] = useState<Occasion>("casual");

  const loadAll = useCallback(async () => {
    const sb = getSupabaseClient();
    if (!sb || !user) return;
    setLoadingData(true);
    try {
      const [fr, sh] = await Promise.all([
        fetchFriendships(sb, user.id),
        fetchSharedOutfits(sb, user.id),
      ]);
      setFriendships(fr);
      setSharedOutfits(sh);
    } finally {
      setLoadingData(false);
    }
  }, [user]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!shareOutfitId && outfits[0]) setShareOutfitId(outfits[0].id);
  }, [outfits, shareOutfitId]);

  const accepted = useMemo(
    () => friendships.filter((f) => f.status === "accepted"),
    [friendships]
  );
  const incoming = useMemo(
    () =>
      friendships.filter(
        (f) => f.status === "pending" && f.addresseeId === user?.id
      ),
    [friendships, user?.id]
  );
  const outgoing = useMemo(
    () =>
      friendships.filter(
        (f) => f.status === "pending" && f.requesterId === user?.id
      ),
    [friendships, user?.id]
  );

  useEffect(() => {
    if (!shareFriendId && accepted[0]) setShareFriendId(accepted[0].other.id);
  }, [accepted, shareFriendId]);

  const receivedLooks = useMemo(
    () => sharedOutfits.filter((s) => s.recipientId === user?.id),
    [sharedOutfits, user?.id]
  );

  useEffect(() => {
    if (!matchSourceId && receivedLooks[0]) setMatchSourceId(receivedLooks[0].id);
  }, [receivedLooks, matchSourceId]);

  const relationshipMap = useMemo(() => {
    const map = new Map<string, FriendshipRecord>();
    friendships.forEach((f) => map.set(f.other.id, f));
    return map;
  }, [friendships]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getSupabaseClient();
    if (!sb || !user || query.trim().length < 2) return;
    setSearching(true);
    const res = await searchUsersByUsername(sb, query, user.id);
    setSearchResults(res);
    setSearching(false);
    if (res.length === 0) showToast("No user found with that @username");
  };

  const handleSendRequest = async (target: FriendProfile) => {
    const sb = getSupabaseClient();
    if (!sb || !user) return;
    const res = await sendFriendRequest(sb, user.id, target.id);
    if (res.ok) {
      showToast(`Sent request to @${target.username}!`, "volt");
      void loadAll();
    } else {
      showToast(res.error || "Could not send request");
    }
  };

  const handleRespond = async (id: string, status: "accepted" | "declined") => {
    const sb = getSupabaseClient();
    if (!sb) return;
    const res = await respondFriendRequest(sb, id, status);
    if (res.ok) {
      showToast(status === "accepted" ? "Friend added!" : "Request declined", "volt");
      void loadAll();
    } else {
      showToast(res.error || "Action failed");
    }
  };

  const handleRemove = async (id: string) => {
    const sb = getSupabaseClient();
    if (!sb) return;
    await removeFriendship(sb, id);
    showToast("Removed");
    void loadAll();
  };

  const handleShareOutfit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getSupabaseClient();
    const outfit = outfits.find((o) => o.id === shareOutfitId);
    if (!sb || !user || !outfit || !shareFriendId) return;
    setSendingShare(true);
    const res = await shareOutfitToFriend(
      sb,
      user.id,
      shareFriendId,
      outfit,
      items,
      shareMessage
    );
    setSendingShare(false);
    if (res.ok) {
      showToast(`Shared "${outfit.name}"!`, "volt");
      setShareMessage("");
      void loadAll();
    } else {
      showToast(res.error || "Could not share outfit");
    }
  };

  const handleReact = async (id: string, reaction: "fire" | "heart" | "clean") => {
    const sb = getSupabaseClient();
    if (!sb) return;
    await reactToSharedOutfit(sb, id, reaction);
    setSharedOutfits((prev) =>
      prev.map((s) => (s.id === id ? { ...s, reaction } : s))
    );
  };

  const activeMatchLook = useMemo(
    () => receivedLooks.find((l) => l.id === matchSourceId) ?? null,
    [receivedLooks, matchSourceId]
  );

  const duoResult = useMemo(() => {
    const palette = activeMatchLook?.palette ?? ["#1A1A1C", "#ECE5D5"];
    return matchOutfitWithFriend(items, palette, matchOccasion);
  }, [activeMatchLook?.palette, items, matchOccasion]);

  if (!user) {
    return (
      <PageTransition className="max-w-md mx-auto min-h-[calc(100dvh-160px)] flex items-center justify-center">
        <div className="w-full rounded-[30px] bg-[var(--bg-surface)] border border-[var(--line)] p-7 sm:p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-[var(--volt)] flex items-center justify-center">
            <Users className="w-6 h-6 text-[#111110]" />
          </div>
          <h1 className="font-display text-[28px] font-bold tracking-[-0.03em]">
            Friends &amp; Duo Fits
          </h1>
          <p className="text-[13px] text-[var(--ink-muted)] leading-relaxed">
            Sign in to claim your @username, add friends, share outfits, and match looks together.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium"
          >
            <LogIn className="w-4 h-4 text-[var(--volt)]" />
            Sign In to Connect
          </Link>
        </div>
      </PageTransition>
    );
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)] mb-1">
            {profile.username ? `@${profile.username}` : "Add your @username in Profile"} ·{" "}
            {accepted.length} friends
          </p>
          <h1 className="font-display text-[32px] sm:text-[42px] font-semibold tracking-[-0.04em] leading-none">
            Friends<span className="text-[var(--cobalt)]">.</span>
          </h1>
        </div>

        {/* Horizontal Tab Bar */}
        <div className="self-start sm:self-auto inline-flex p-1 rounded-full bg-[var(--bg-surface)] border border-[var(--line)]">
          {[
            { id: "friends" as const, label: `Friends${incoming.length ? ` (${incoming.length})` : ""}` },
            { id: "shared" as const, label: "Shared" },
            { id: "match" as const, label: "Match Fit" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "relative px-4 py-1.5 rounded-full text-[13px] font-medium cursor-pointer transition-colors",
                tab === t.id ? "text-[var(--bg-canvas)]" : "text-[var(--ink-muted)]"
              )}
            >
              {tab === t.id && (
                <motion.span
                  layoutId="friends-tab-pill"
                  transition={springSnappy}
                  className="absolute inset-0 rounded-full bg-[var(--ink)]"
                />
              )}
              <span className="relative z-10">{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Prompt to set @username if missing */}
      {!profile.username && (
        <Link
          href="/profile"
          className="block rounded-[22px] bg-[var(--volt)] text-[#111110] px-4 py-3 text-[13px] font-medium"
        >
          Set your <strong>@username</strong> in Profile so friends can search and add you →
        </Link>
      )}

      <AnimatePresence mode="wait">
        {/* TAB 1: SEARCH & FRIENDS */}
        {tab === "friends" && (
          <motion.div
            key="friends"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-6"
          >
            {/* Search by @username */}
            <form onSubmit={handleSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[var(--ink-subtle)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search friends by @username..."
                  className="w-full h-12 pl-10 pr-4 rounded-full bg-[var(--bg-surface)] border border-[var(--line)] text-[14px] focus:outline-none focus:border-[var(--ink)]"
                />
              </div>
              <button
                type="submit"
                disabled={searching || query.trim().length < 2}
                className="h-12 px-5 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium cursor-pointer disabled:opacity-40"
              >
                {searching ? "..." : "Find"}
              </button>
            </form>

            {/* Search Results */}
            {searchResults.length > 0 && (
              <div className="rounded-[26px] bg-[var(--bg-surface)] border border-[var(--line)] divide-y divide-[var(--line)]">
                {searchResults.map((p) => {
                  const rel = relationshipMap.get(p.id);
                  return (
                    <div key={p.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[var(--volt)] text-[#111110] font-display font-bold flex items-center justify-center shrink-0">
                          {p.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold truncate">{p.name}</p>
                          <p className="font-mono text-[11px] text-[var(--ink-muted)] truncate">
                            @{p.username}
                            {p.city ? ` · ${p.city}` : ""}
                          </p>
                        </div>
                      </div>

                      {rel?.status === "accepted" ? (
                        <span className="px-3 py-1 rounded-full bg-[var(--sage)] text-[var(--sage-ink)] text-[11px] font-medium">
                          Friends
                        </span>
                      ) : rel?.status === "pending" ? (
                        <span className="px-3 py-1 rounded-full bg-[var(--bg-studio)] text-[var(--ink-muted)] text-[11px] font-medium">
                          Pending
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleSendRequest(p)}
                          className="h-9 px-3.5 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5 text-[var(--volt)]" />
                          Add
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Incoming Requests */}
            {incoming.length > 0 && (
              <section className="space-y-2.5">
                <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--ink-muted)] px-1">
                  Friend Requests ({incoming.length})
                </p>
                <div className="rounded-[26px] bg-[var(--bg-surface)] border border-[var(--line)] divide-y divide-[var(--line)]">
                  {incoming.map((f) => (
                    <div key={f.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[var(--bg-studio)] font-display font-bold flex items-center justify-center shrink-0">
                          {f.other.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold truncate">{f.other.name}</p>
                          <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                            @{f.other.username}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleRespond(f.id, "accepted")}
                          className="h-9 px-3.5 rounded-full bg-[var(--volt)] text-[#111110] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" strokeWidth={2.5} /> Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRespond(f.id, "declined")}
                          className="w-9 h-9 rounded-full bg-[var(--bg-studio)] flex items-center justify-center text-[var(--ink-muted)] cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Accepted Friends */}
            <section className="space-y-2.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--ink-muted)] px-1">
                Your Circle ({accepted.length})
              </p>
              {loadingData ? (
                <div className="h-24 rounded-[26px] bg-[var(--bg-stone)] animate-pulse" />
              ) : accepted.length === 0 ? (
                <div className="rounded-[26px] bg-[var(--bg-surface)] border border-dashed border-[var(--line-strong)] p-10 text-center space-y-1.5">
                  <p className="font-display text-[19px] font-semibold">No friends added yet</p>
                  <p className="text-[13px] text-[var(--ink-muted)]">
                    Search their @username above to send a request.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {accepted.map((f) => (
                    <div
                      key={f.id}
                      className="rounded-[26px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 flex flex-col gap-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-full bg-[var(--volt)] text-[#111110] font-display text-[18px] font-bold flex items-center justify-center shrink-0">
                            {f.other.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[15px] font-semibold truncate">{f.other.name}</p>
                            <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                              @{f.other.username}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleRemove(f.id)}
                          className="w-8 h-8 rounded-full bg-[var(--bg-studio)] flex items-center justify-center text-[var(--ink-subtle)] hover:text-[#b42318] cursor-pointer"
                          aria-label="Remove friend"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShareFriendId(f.other.id);
                            setTab("shared");
                          }}
                          className="flex-1 h-9 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5 text-[var(--volt)]" />
                          Share Look
                        </button>
                        <button
                          type="button"
                          onClick={() => setTab("match")}
                          className="flex-1 h-9 rounded-full bg-[var(--bg-studio)] text-[var(--ink)] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Match Fit
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Outgoing Sent */}
            {outgoing.length > 0 && (
              <section className="space-y-2">
                <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--ink-muted)] px-1">
                  Sent Requests ({outgoing.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {outgoing.map((f) => (
                    <span
                      key={f.id}
                      className="inline-flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-full bg-[var(--bg-surface)] border border-[var(--line)] text-[12px]"
                    >
                      @{f.other.username}
                      <button
                        type="button"
                        onClick={() => void handleRemove(f.id)}
                        className="w-5 h-5 rounded-full bg-[var(--bg-studio)] flex items-center justify-center cursor-pointer"
                        aria-label="Cancel request"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </section>
            )}
          </motion.div>
        )}

        {/* TAB 2: SHARE & INBOX */}
        {tab === "shared" && (
          <motion.div
            key="shared"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            {/* Share Form */}
            <form
              onSubmit={handleShareOutfit}
              className="lg:col-span-5 rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 space-y-4"
            >
              <h2 className="font-display text-[20px] font-semibold">Send an Outfit</h2>
              {accepted.length === 0 ? (
                <p className="text-[13px] text-[var(--ink-muted)]">
                  Add a friend first to share looks with them.
                </p>
              ) : outfits.length === 0 ? (
                <p className="text-[13px] text-[var(--ink-muted)]">
                  Save an outfit in Stylist or Moodboard first.
                </p>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                      To Friend
                    </label>
                    <select
                      value={shareFriendId}
                      onChange={(e) => setShareFriendId(e.target.value)}
                      className="w-full h-11 px-4 rounded-2xl bg-[var(--bg-studio)] text-[13px]"
                    >
                      {accepted.map((f) => (
                        <option key={f.other.id} value={f.other.id}>
                          {f.other.name} (@{f.other.username})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                      Outfit
                    </label>
                    <select
                      value={shareOutfitId}
                      onChange={(e) => setShareOutfitId(e.target.value)}
                      className="w-full h-11 px-4 rounded-2xl bg-[var(--bg-studio)] text-[13px]"
                    >
                      {outfits.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name} ({o.occasion})
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    value={shareMessage}
                    onChange={(e) => setShareMessage(e.target.value)}
                    placeholder="Add a note (e.g. Wearing this tonight!)"
                    className="w-full h-11 px-4 rounded-2xl bg-[var(--bg-studio)] text-[13px]"
                  />
                  <button
                    type="submit"
                    disabled={sendingShare}
                    className="w-full h-11 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[13px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-4 h-4 text-[var(--volt)]" />
                    {sendingShare ? "Sending..." : "Send Look"}
                  </button>
                </>
              )}
            </form>

            {/* Received Feed */}
            <div className="lg:col-span-7 space-y-4">
              <h2 className="font-display text-[20px] font-semibold">
                Shared With You ({receivedLooks.length})
              </h2>
              {receivedLooks.length === 0 ? (
                <div className="rounded-[26px] bg-[var(--bg-surface)] border border-dashed border-[var(--line-strong)] p-10 text-center text-[13px] text-[var(--ink-muted)]">
                  Looks friends send you will appear here.
                </div>
              ) : (
                receivedLooks.map((sh) => (
                  <div
                    key={sh.id}
                    className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[14px] font-semibold">{sh.outfitName}</p>
                        <p className="font-mono text-[10px] text-[var(--ink-muted)]">
                          from @{sh.otherUsername} · {sh.occasion}
                        </p>
                      </div>
                      <div className="flex -space-x-1">
                        {sh.palette.slice(0, 4).map((hex, idx) => (
                          <span
                            key={idx}
                            className="w-4 h-4 rounded-full border border-white"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>

                    {sh.itemsSnapshot.length > 0 && (
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                        {sh.itemsSnapshot.map((it, idx) => (
                          <div
                            key={idx}
                            className="aspect-square rounded-2xl bg-[#F4F2EE] p-1.5 flex items-center justify-center"
                          >
                            <img
                              src={it.imageUrl}
                              alt={it.name}
                              className="w-full h-full object-contain rounded-lg"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {sh.message && (
                      <p className="text-[13px] text-[var(--ink-muted)]">{sh.message}</p>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex gap-1.5">
                        {(
                          [
                            { id: "fire", icon: Flame, label: "Fire" },
                            { id: "heart", icon: Heart, label: "Love" },
                            { id: "clean", icon: Sparkles, label: "Clean" },
                          ] as const
                        ).map(({ id, icon: Icon, label }) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => void handleReact(sh.id, id)}
                            className={cn(
                              "px-3 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer",
                              sh.reaction === id
                                ? "bg-[var(--volt)] text-[#111110]"
                                : "bg-[var(--bg-studio)] text-[var(--ink-muted)]"
                            )}
                          >
                            <Icon className="w-3 h-3" />
                            {label}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMatchSourceId(sh.id);
                          setTab("match");
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-[var(--ink)] text-[var(--bg-canvas)] text-[11px] font-medium cursor-pointer"
                      >
                        Match With This
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}

        {/* TAB 3: DUO MATCH FIT */}
        {tab === "match" && (
          <motion.div
            key="match"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-5"
          >
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {OCCASIONS.slice(0, 6).map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => setMatchOccasion(o.value)}
                  className={cn(
                    "px-4 py-2 rounded-full text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer",
                    matchOccasion === o.value
                      ? "bg-[var(--ink)] text-[var(--bg-canvas)]"
                      : "bg-[var(--bg-surface)] border border-[var(--line)] text-[var(--ink-muted)]"
                  )}
                >
                  {o.emoji} {o.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Friend's Look */}
              <div className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                    Friend&apos;s Look
                  </span>
                  {receivedLooks.length > 0 && (
                    <select
                      value={matchSourceId}
                      onChange={(e) => setMatchSourceId(e.target.value)}
                      className="text-[11px] bg-[var(--bg-studio)] px-3 py-1 rounded-full"
                    >
                      {receivedLooks.map((l) => (
                        <option key={l.id} value={l.id}>
                          @{l.otherUsername} · {l.outfitName}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {activeMatchLook ? (
                  <>
                    <h2 className="font-display text-[22px] font-semibold">
                      {activeMatchLook.outfitName}
                    </h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {activeMatchLook.itemsSnapshot.map((it, idx) => (
                        <div
                          key={idx}
                          className="aspect-square rounded-2xl bg-[#F4F2EE] p-2 flex items-center justify-center"
                        >
                          <img
                            src={it.imageUrl}
                            alt={it.name}
                            className="w-full h-full object-contain rounded-lg"
                          />
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-[13px] text-[var(--ink-muted)] py-12 text-center">
                    Ask a friend to share an outfit to match side by side. Matching with a clean neutral palette below for now!
                  </p>
                )}
              </div>

              {/* Your Coordinated Match */}
              <div className="rounded-[28px] bg-[var(--bg-surface)] border border-[var(--line)] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                    Your Coordinated Match
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[var(--volt)] text-[#111110] font-mono text-[10px] font-semibold">
                    {duoResult.score}% harmony
                  </span>
                </div>

                <OutfitCollage items={duoResult.matchedItems} interactive />
                <p className="text-[13px] text-[var(--ink-muted)]">{duoResult.reasoning}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageTransition>
  );
}

export default function FriendsPage() {
  return (
    <Suspense fallback={<div className="h-[360px] rounded-[28px] bg-[var(--bg-stone)] animate-pulse" />}>
      <FriendsInner />
    </Suspense>
  );
}

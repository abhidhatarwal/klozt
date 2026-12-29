-- ============================================================================
-- Klozt — Friends, Requests, Shared Outfits & Duo Matching Migration
-- Run this once in Supabase Dashboard -> SQL Editor -> New query -> Run.
-- Safe & re-runnable (does not drop any existing wardrobe data).
-- ============================================================================

-- 1. Add searchable @username to profiles
alter table public.profiles
  add column if not exists username text;

create unique index if not exists idx_profiles_username_lower
  on public.profiles (lower(username))
  where username is not null;

-- Allow authenticated users to discover other profiles that have a @username
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_select_discover" on public.profiles;
create policy "profiles_select_discover" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id or username is not null);

-- 2. Friendships (Requests + Accepted Friends)
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users (id) on delete cascade,
  addressee_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint friendships_no_self check (requester_id <> addressee_id)
);

create unique index if not exists idx_friendships_pair
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

create index if not exists idx_friendships_requester on public.friendships (requester_id);
create index if not exists idx_friendships_addressee on public.friendships (addressee_id);

-- 3. Shared Outfits (Snapshot cards sent between accepted friends)
create table if not exists public.shared_outfits (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users (id) on delete cascade,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  outfit_name text not null,
  occasion text not null default 'casual',
  message text not null default '',
  palette text[] not null default '{}',
  items_snapshot jsonb not null default '[]'::jsonb,
  reaction text check (reaction in ('fire', 'heart', 'clean') or reaction is null),
  created_at timestamptz not null default now()
);

create index if not exists idx_shared_outfits_recipient on public.shared_outfits (recipient_id, created_at desc);
create index if not exists idx_shared_outfits_sender on public.shared_outfits (sender_id, created_at desc);

-- Explicit Data API grants
grant select, insert, update, delete on table public.friendships, public.shared_outfits to authenticated;

-- Enable RLS
alter table public.friendships enable row level security;
alter table public.shared_outfits enable row level security;

-- Friendships RLS Policies
drop policy if exists "friendships_select_own" on public.friendships;
drop policy if exists "friendships_insert_own" on public.friendships;
drop policy if exists "friendships_update_addressee" on public.friendships;
drop policy if exists "friendships_delete_own" on public.friendships;

create policy "friendships_select_own" on public.friendships
  for select to authenticated
  using ((select auth.uid()) = requester_id or (select auth.uid()) = addressee_id);

create policy "friendships_insert_own" on public.friendships
  for insert to authenticated
  with check ((select auth.uid()) = requester_id);

create policy "friendships_update_addressee" on public.friendships
  for update to authenticated
  using ((select auth.uid()) = addressee_id)
  with check ((select auth.uid()) = addressee_id);

create policy "friendships_delete_own" on public.friendships
  for delete to authenticated
  using ((select auth.uid()) = requester_id or (select auth.uid()) = addressee_id);

-- Shared Outfits RLS Policies (only accepted friends can send)
drop policy if exists "shared_outfits_select_own" on public.shared_outfits;
drop policy if exists "shared_outfits_insert_friends" on public.shared_outfits;
drop policy if exists "shared_outfits_update_recipient" on public.shared_outfits;
drop policy if exists "shared_outfits_delete_own" on public.shared_outfits;

create policy "shared_outfits_select_own" on public.shared_outfits
  for select to authenticated
  using ((select auth.uid()) = sender_id or (select auth.uid()) = recipient_id);

create policy "shared_outfits_insert_friends" on public.shared_outfits
  for insert to authenticated
  with check (
    (select auth.uid()) = sender_id
    and exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and (
          (f.requester_id = sender_id and f.addressee_id = recipient_id)
          or (f.requester_id = recipient_id and f.addressee_id = sender_id)
        )
    )
  );

create policy "shared_outfits_update_recipient" on public.shared_outfits
  for update to authenticated
  using ((select auth.uid()) = recipient_id)
  with check ((select auth.uid()) = recipient_id);

create policy "shared_outfits_delete_own" on public.shared_outfits
  for delete to authenticated
  using ((select auth.uid()) = sender_id or (select auth.uid()) = recipient_id);

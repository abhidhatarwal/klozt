-- ============================================================================
-- Klozt v2 — Production Supabase Postgres Schema, RLS & Storage Policies
-- Run this in your Klozt Supabase project: SQL Editor -> New query -> Run.
-- Follows Supabase Postgres best practices:
--   - RLS enabled on every public table
--   - Explicit TO authenticated + (select auth.uid()) = user_id
--   - WITH CHECK on all INSERT / UPDATE policies
--   - Proper user_id indexes & private Storage bucket policies
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default 'Alex',
  city text not null default 'Tokyo',
  currency text not null default 'USD' check (currency in ('INR', 'USD', 'EUR', 'GBP')),
  temp_unit text not null default 'C' check (temp_unit in ('C', 'F')),
  preferred_vibes text[] not null default array['minimal', 'baggy'],
  theme text not null default 'light' check (theme in ('light', 'dark')),
  color_season text not null default 'Neutral / All',
  silhouette text not null default 'relaxed',
  auto_laundry_prompt boolean not null default true,
  custom_collections text[] not null default array['Core Capsule', 'College / Work', 'Weekend', 'Evening', 'Travel'],
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 2. Wardrobe Items
create table if not exists public.wardrobe_items (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  code text not null default 'NO. 001',
  name text not null,
  image_url text not null,
  category text not null check (category in ('top', 'bottom', 'outerwear', 'shoes', 'accessory', 'dress')),
  subcategory text not null default '',
  primary_color text not null default 'Neutral',
  color_hex text not null default '#D9D4CB',
  pattern text not null default 'Solid',
  fabric text not null default 'Cotton',
  seasons text[] not null default array['all'],
  occasions text[] not null default array['casual'],
  brand text not null default '',
  size text not null default 'M',
  price numeric(10, 2) not null default 0,
  purchase_date text,
  status text not null default 'clean' check (status in ('clean', 'laundry', 'dry_clean')),
  wear_count integer not null default 0,
  wears_since_wash integer not null default 0,
  max_wears_before_laundry integer not null default 3,
  care_notes text not null default '',
  collections text[] not null default '{}',
  lent_to text,
  lent_at timestamptz,
  archived boolean not null default false,
  archive_reason text check (archive_reason in ('sold', 'donated', 'retired') or archive_reason is null),
  resale_price numeric(10, 2) default 0,
  last_worn_at timestamptz,
  favorite boolean not null default false,
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 3. Outfits
create table if not exists public.outfits (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  item_ids text[] not null default '{}',
  occasion text not null default 'casual',
  vibe text not null default 'minimal',
  season text not null default 'all',
  ai_reasoning text not null default '',
  score integer not null default 90,
  favorite boolean not null default false,
  wear_count integer not null default 0,
  source text not null default 'ai' check (source in ('ai', 'manual')),
  canvas jsonb,
  created_at timestamptz not null default now()
);

-- 4. Wear Logs
create table if not exists public.wear_logs (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  worn_date text not null,
  outfit_id text,
  outfit_name text not null,
  item_ids text[] not null default '{}',
  weather_temp numeric(5, 1),
  note text,
  selfie_url text,
  rating text check (rating in ('up', 'down') or rating is null),
  created_at timestamptz not null default now()
);

-- 5. Planned Looks (Future Calendar)
create table if not exists public.planned_looks (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  planned_date text not null,
  event text not null default 'Planned Fit',
  outfit_name text not null,
  outfit_id text,
  item_ids text[] not null default '{}',
  note text,
  created_at timestamptz not null default now()
);

-- 6. Packing Lists
create table if not exists public.packing_lists (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  destination text not null,
  start_date text not null,
  end_date text not null,
  temp_c numeric(5, 1) not null default 20,
  is_rainy boolean not null default false,
  vibe text not null default 'minimal',
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 7. Wishlist Items
create table if not exists public.wishlist_items (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  image_url text not null default '',
  category text not null check (category in ('top', 'bottom', 'outerwear', 'shoes', 'accessory', 'dress')),
  primary_color text not null default 'Neutral',
  color_hex text not null default '#D9D4CB',
  brand text not null default '',
  price numeric(10, 2) not null default 0,
  source_url text,
  compatibility_score integer not null default 0,
  matching_item_ids text[] not null default '{}',
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 8. Style Feedback (Learning Stylist)
create table if not exists public.style_feedback (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  item_ids text[] not null default '{}',
  sentiment text not null check (sentiment in ('up', 'down')),
  tag text,
  created_at timestamptz not null default now()
);

-- Indexes for fast per-user RLS queries
create index if not exists idx_wardrobe_items_user_id on public.wardrobe_items (user_id);
create index if not exists idx_wardrobe_items_user_status on public.wardrobe_items (user_id, status);
create index if not exists idx_outfits_user_id on public.outfits (user_id);
create index if not exists idx_wear_logs_user_date on public.wear_logs (user_id, worn_date desc);
create index if not exists idx_planned_looks_user_date on public.planned_looks (user_id, planned_date);
create index if not exists idx_packing_lists_user_id on public.packing_lists (user_id);
create index if not exists idx_wishlist_items_user_id on public.wishlist_items (user_id);
create index if not exists idx_style_feedback_user_id on public.style_feedback (user_id);

-- Explicit Data API grants for authenticated users
grant usage on schema public to authenticated;
grant select, insert, update, delete on table
  public.profiles,
  public.wardrobe_items,
  public.outfits,
  public.wear_logs,
  public.planned_looks,
  public.packing_lists,
  public.wishlist_items,
  public.style_feedback
to authenticated;

-- Enable RLS on every table
alter table public.profiles enable row level security;
alter table public.wardrobe_items enable row level security;
alter table public.outfits enable row level security;
alter table public.wear_logs enable row level security;
alter table public.planned_looks enable row level security;
alter table public.packing_lists enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.style_feedback enable row level security;

-- Drop existing policies safely so script is re-runnable
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "profiles_delete_own" on public.profiles;

create policy "profiles_select_own" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "profiles_delete_own" on public.profiles for delete to authenticated using ((select auth.uid()) = id);

do $$
declare
  t text;
begin
  foreach t in array array[
    'wardrobe_items',
    'outfits',
    'wear_logs',
    'planned_looks',
    'packing_lists',
    'wishlist_items',
    'style_feedback'
  ] loop
    execute format('drop policy if exists "%s_select_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_insert_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_update_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_delete_own" on public.%I', t, t);

    execute format(
      'create policy "%s_select_own" on public.%I for select to authenticated using ((select auth.uid()) = user_id)',
      t, t
    );
    execute format(
      'create policy "%s_insert_own" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)',
      t, t
    );
    execute format(
      'create policy "%s_update_own" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      t, t
    );
    execute format(
      'create policy "%s_delete_own" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)',
      t, t
    );
  end loop;
end $$;

-- Private Storage Bucket for garment photos & OOTD selfies
insert into storage.buckets (id, name, public)
values ('wardrobe-images', 'wardrobe-images', false)
on conflict (id) do nothing;

drop policy if exists "wardrobe_images_select_own" on storage.objects;
drop policy if exists "wardrobe_images_insert_own" on storage.objects;
drop policy if exists "wardrobe_images_update_own" on storage.objects;
drop policy if exists "wardrobe_images_delete_own" on storage.objects;

-- Upsert requires SELECT + INSERT + UPDATE
create policy "wardrobe_images_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'wardrobe-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "wardrobe_images_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'wardrobe-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "wardrobe_images_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'wardrobe-images' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'wardrobe-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "wardrobe_images_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'wardrobe-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Ready-to-run Supabase Postgres schema for Klozt.
-- Enable RLS so each user can only access their own wardrobe.

create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default 'Alex',
  city text not null default 'Tokyo',
  currency text not null default 'USD',
  temp_unit text not null default 'C',
  preferred_vibes text[] not null default array['minimal', 'baggy'],
  created_at timestamptz not null default now()
);

create table if not exists public.wardrobe_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  code text not null,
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
  purchase_date date,
  status text not null default 'clean' check (status in ('clean', 'laundry', 'dry_clean')),
  wear_count integer not null default 0,
  last_worn_at timestamptz,
  favorite boolean not null default false,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.outfits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  item_ids uuid[] not null default '{}',
  occasion text not null default 'casual',
  vibe text not null default 'minimal',
  season text not null default 'all',
  ai_reasoning text not null default '',
  score integer not null default 90,
  favorite boolean not null default false,
  wear_count integer not null default 0,
  source text not null default 'ai' check (source in ('ai', 'manual')),
  created_at timestamptz not null default now()
);

create table if not exists public.wear_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  worn_date date not null default current_date,
  outfit_id uuid references public.outfits (id) on delete set null,
  outfit_name text not null,
  item_ids uuid[] not null default '{}',
  weather_temp numeric(5, 1),
  note text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.wardrobe_items enable row level security;
alter table public.outfits enable row level security;
alter table public.wear_logs enable row level security;

create policy "Own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "Own items" on public.wardrobe_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own outfits" on public.outfits
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own wear logs" on public.wear_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Storage bucket: create a private bucket named "wardrobe-images"
-- and scope object access to auth.uid() folder prefix.

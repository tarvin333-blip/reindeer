-- Run this once in your free Supabase project's SQL Editor to enable Live Online PvP & Hall of Fame!
create table if not exists public.pvp_profiles (
  id text primary key,
  name text not null,
  rating integer not null default 1000,
  power_score integer not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  stars_total integer not null default 0,
  profile_json jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_pvp_profiles_rating on public.pvp_profiles (rating desc, power_score desc);

alter table public.pvp_profiles enable row level security;

-- Allow players to read the Hall of Fame & upload/update their own hero snapshot
drop policy if exists "Public read pvp_profiles" on public.pvp_profiles;
create policy "Public read pvp_profiles"
  on public.pvp_profiles for select
  using (true);

drop policy if exists "Public upsert pvp_profiles" on public.pvp_profiles;
create policy "Public upsert pvp_profiles"
  on public.pvp_profiles for insert
  with check (true);

drop policy if exists "Public update pvp_profiles" on public.pvp_profiles;
create policy "Public update pvp_profiles"
  on public.pvp_profiles for update
  using (true)
  with check (true);

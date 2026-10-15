-- ============================================================
-- IRON — Supabase schema
-- Paste this whole file into: Supabase Dashboard → SQL Editor → New query → Run.
--
-- The app is single-user with no auth: these two tables are intentionally
-- open to the publishable (anon) key. Anyone who has your app URL AND your
-- key can read/write this data — keep the deployed URL private.
-- ============================================================

create table if not exists public.events (
  date date primary key,
  status text not null check (status in ('done', 'skip_carry', 'skip_drop', 'reset')),
  updated_at timestamptz not null
);

create table if not exists public.weights (
  date date primary key,
  kg numeric(6, 2) not null check (kg > 0 and kg < 500),
  updated_at timestamptz not null
);

-- No auth in this app — intentionally no RLS.
alter table public.events disable row level security;
alter table public.weights disable row level security;

grant select, insert, update, delete on public.events to anon, authenticated, service_role;
grant select, insert, update, delete on public.weights to anon, authenticated, service_role;

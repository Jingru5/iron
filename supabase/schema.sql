-- ============================================================
-- IRON — Supabase schema (authenticated, single user)
--
-- Fresh install:
--   1. Dashboard → Authentication → Users → Add user.
--      Use your email + a strong password and enable "Auto Confirm User".
--   2. Paste this whole file into SQL Editor → New query → Run.
--   3. In Authentication → Providers → Email, turn OFF "Allow new users
--      to sign up" so nobody else can create an account.
--
-- Security model:
--   RLS is enabled on all tables. Only the signed-in owner can read or
--   write their rows. The publishable/anon key shipped in the web app is
--   public by design; RLS — not the key — protects the data.
--
-- Upgrading an existing database? Run supabase/migrate-auth.sql (adds
-- user_id + RLS to old open tables), supabase/migrate-phases.sql (adds the
-- phase-history table), and supabase/migrate-plan-state.sql (adds schedule
-- selection + custom schedules) instead.
-- ============================================================

-- Guard: stop early if the old (pre-auth) tables already exist.
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name in ('events', 'weights')
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name in ('events', 'weights')
      and column_name = 'user_id'
  ) then
    raise exception
      'Existing events/weights tables without user_id found. Run supabase/migrate-auth.sql instead of schema.sql.';
  end if;
end $$;

create table if not exists public.events (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  status text not null check (status in ('done', 'skip_carry', 'skip_drop', 'reset')),
  updated_at timestamptz not null,
  primary key (user_id, date)
);

create table if not exists public.weights (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  kg numeric(6, 2) not null check (kg > 0 and kg < 500),
  updated_at timestamptz not null,
  primary key (user_id, date)
);

-- One archived run of the plan ("phase"). Rows are immutable snapshots
-- written when the user completes a program; the app syncs them by
-- last-write-wins on updated_at. id is a client-generated text key.
create table if not exists public.phases (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  plan_name text not null,
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  start_weight numeric(6, 2) check (start_weight is null or (start_weight > 0 and start_weight < 500)),
  end_weight numeric(6, 2) check (end_weight is null or (end_weight > 0 and end_weight < 500)),
  completed boolean not null,
  completed_on date check (completed_on is null or completed),
  done_count integer not null check (done_count >= 0),
  plan_length integer not null check (plan_length > 0),
  longest_streak integer not null check (longest_streak >= 0),
  updated_at timestamptz not null,
  primary key (user_id, id)
);

-- Active schedule + user-customized schedules, stored as one LWW document.
create table if not exists public.plan_state (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  active_schedule_id text not null,
  custom_schedules jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null
);

alter table public.events enable row level security;
alter table public.weights enable row level security;
alter table public.phases enable row level security;
alter table public.plan_state enable row level security;

drop policy if exists "owner can read and write events" on public.events;
create policy "owner can read and write events" on public.events
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "owner can read and write weights" on public.weights;
create policy "owner can read and write weights" on public.weights
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "owner can read and write phases" on public.phases;
create policy "owner can read and write phases" on public.phases
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "owner can read and write plan_state" on public.plan_state;
create policy "owner can read and write plan_state" on public.plan_state
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- The anon key is public in the web bundle; it must not reach these tables.
revoke all on public.events from anon;
revoke all on public.weights from anon;
revoke all on public.phases from anon;
revoke all on public.plan_state from anon;
grant select, insert, update, delete on public.events to authenticated;
grant select, insert, update, delete on public.weights to authenticated;
grant select, insert, update, delete on public.phases to authenticated;
grant select, insert, update, delete on public.plan_state to authenticated;

-- Make PostgREST pick up the new columns/keys immediately.
notify pgrst, 'reload schema';

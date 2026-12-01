-- ============================================================
-- IRON — add the phase-history table to an existing database
--
-- The app now archives each finished run of the plan ("phase") into a
-- `phases` table so History survives data resets and syncs across
-- devices. Run this once, in SQL Editor → New query → Run.
--
-- Safe to run repeatedly (create table if not exists). Fresh projects
-- don't need it — supabase/schema.sql already creates everything.
-- ============================================================

begin;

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

alter table public.phases enable row level security;

drop policy if exists "owner can read and write phases" on public.phases;
create policy "owner can read and write phases" on public.phases
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- The anon key is what the public web bundle uses; block it.
revoke all on public.phases from anon;
grant select, insert, update, delete on public.phases to authenticated;

-- Make PostgREST pick up the new table immediately.
notify pgrst, 'reload schema';

commit;

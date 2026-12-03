-- ============================================================
-- IRON — add synced schedule selection + custom schedules.
--
-- Run this once in the Supabase SQL Editor on an existing database.
-- Safe to run repeatedly.
-- ============================================================

create table if not exists public.plan_state (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  active_schedule_id text not null,
  custom_schedules jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null
);

alter table public.plan_state enable row level security;

drop policy if exists "owner can read and write plan_state" on public.plan_state;
create policy "owner can read and write plan_state" on public.plan_state
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.plan_state from anon;
grant select, insert, update, delete on public.plan_state to authenticated;

notify pgrst, 'reload schema';

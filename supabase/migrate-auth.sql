-- ============================================================
-- IRON — migrate an existing database to authenticated RLS
--
-- Do this once, in order:
--   1. Dashboard → Authentication → Users → Add user.
--      Create your email + password account (enable "Auto Confirm User").
--   2. Paste this file into SQL Editor → New query → Run.
--   3. In Authentication → Providers → Email, turn OFF "Allow new users
--      to sign up" so nobody else can create an account.
--
-- The script refuses to run unless the project has exactly one auth user.
-- It assigns every existing workout/weight row to that user, adds a
-- (user_id, date) primary key, enables RLS, and blocks the anon role.
-- ============================================================

begin;

do $$
declare
  owner uuid;
  user_count int;
begin
  select count(*) into user_count from auth.users;

  if user_count = 0 then
    raise exception
      'No auth user found. Create your user in Authentication → Users first, then re-run this migration.';
  elsif user_count > 1 then
    raise exception
      'Found % auth users. This app is single-user. Delete the extra users (or edit this script to choose the owner) and re-run.',
      user_count;
  end if;

  select id into owner from auth.users limit 1;

  alter table public.events add column if not exists user_id uuid;
  alter table public.weights add column if not exists user_id uuid;

  update public.events set user_id = owner where user_id is null;
  update public.weights set user_id = owner where user_id is null;

  alter table public.events alter column user_id set not null;
  alter table public.weights alter column user_id set not null;

  alter table public.events drop constraint if exists events_pkey;
  alter table public.events add constraint events_pkey primary key (user_id, date);

  alter table public.weights drop constraint if exists weights_pkey;
  alter table public.weights add constraint weights_pkey primary key (user_id, date);

  alter table public.events drop constraint if exists events_user_id_fkey;
  alter table public.events
    add constraint events_user_id_fkey
    foreign key (user_id) references auth.users(id) on delete cascade;

  alter table public.weights drop constraint if exists weights_user_id_fkey;
  alter table public.weights
    add constraint weights_user_id_fkey
    foreign key (user_id) references auth.users(id) on delete cascade;
end $$;

alter table public.events enable row level security;
alter table public.weights enable row level security;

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

-- The anon role is what the public web bundle uses before login. Block it.
revoke all on public.events from anon;
revoke all on public.weights from anon;
grant select, insert, update, delete on public.events to authenticated;
grant select, insert, update, delete on public.weights to authenticated;

-- Make PostgREST pick up the new columns/keys immediately.
notify pgrst, 'reload schema';

commit;

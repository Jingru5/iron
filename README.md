# IRON — P90X3 schedule tracker

A single-user workout tracker PWA: the 13-week P90X3 Classic, Lean, Mass, and
Doubles schedules as queues you work through day by day, a calendar of what
actually happened, and a bodyweight log. Pick a schedule for each run, customize
any day into your own saved plan, and browse it block by block on the Plan tab.
Black + neon design, installable to the iPhone home screen, and offline-capable.

Built with Expo (SDK 58) + expo-router + TypeScript on the front, Supabase
(Auth + row-level security, single user) for storage, and Cloudflare Workers for
hosting.

## How the queue works

The schedule is not tied to calendar dates. It's an ordered queue of 91 plan
days (13 weeks × 7). Start each run on **Classic** (strength-focused),
**Lean** (cardio/mobility-focused), **Mass** (muscle-building), or **Doubles**
(Classic plus extra cardio; most days pair two workouts), and switch schedules
from the Plan tab:

- **Done** — the plan advances.
- **Skip → carry over** — the same workout stays in the queue for tomorrow.
- **Skip → drop it** — the plan advances past it (today still logs as skipped).
- **Missed days** (nothing logged) show on the calendar but don't advance the queue;
  fix them later and the queue re-derives automatically.
- After day 91 the plan restarts from day 1.
- **Rest or Dynamix** days: “Done” means you rested *or* did the optional workout;
  skips on rest days never carry.
- **Doubles days** pair two workouts in one session (e.g. “Agility X + Dynamix”)
  and are planned as 60 minutes.

The Plan tab shows the current program, every block/week/day, and a day editor.
Editing a built-in preset creates a custom copy (e.g. “P90X3 Lean (Custom)”),
switches the active program to it, and leaves the preset untouched. Custom
schedules are saved locally and synced across devices. **Complete program**
archives the run to History — COMPLETE when all 91 workouts were done, otherwise
INCOMPLETE — then clears the workout log; weigh-ins are kept.

## Dates & timezone

Day keys (`YYYY-MM-DD`) are always the **device's local calendar date** — for this
setup, `America/Toronto`. The day rolls over at local midnight, never at UTC
midnight, so a late-evening workout still counts as that day. Sync timestamps are
UTC instants used only for last-write-wins merging, so they are
timezone-independent.

## Security & login

The Supabase publishable/anon key is embedded in the web bundle and is public
by design — it is not a secret. Data is protected by **row-level security**:
every row carries a `user_id`, and the policies only let `auth.uid()` read or
write its own rows. The `anon` role has no table access at all.

Because RLS needs an identity, the app has a one-time login. Supabase persists
the session in local storage and refreshes it automatically, so the password is
only entered once per device. The password itself is never stored. To revoke a
device, sign out in Settings or delete the session under Authentication →
Sessions in the dashboard.

There is no secure way to skip login while also keeping the data private: any
password or key embedded in the app can be extracted by anyone who opens it.
The persistent session is the closest equivalent to “no login” after the first
use.

## Setup

Requires **Node 22+**.

```bash
npm install
cp .env.example .env   # fill in your Supabase project URL + publishable key
```

Then, in the Supabase dashboard:

1. **Authentication → Users → Add user** — create the single account (email +
   password) and enable **Auto Confirm User**.
2. **SQL Editor** — paste `supabase/schema.sql` and run it (fresh project), or
   `supabase/migrate-auth.sql` if the old open tables already exist. Databases
   created before the History tab also need `supabase/migrate-phases.sql`
   (adds the `phases` table), and databases created before schedule management
   also need `supabase/migrate-plan-state.sql` (adds the synced `plan_state`
   table). Both are safe to run repeatedly.
3. **Authentication → Providers → Email** — turn **off** “Allow new users to
   sign up”. This app is single-user; the login screen only signs in.
4. Optionally enable **leaked password protection** under Authentication →
   Providers → Email.

Without Supabase keys the app still runs local-only and skips the login screen.

## Development

```bash
npm start                 # Expo dev server (press w for web)
npm run typecheck         # tsc --noEmit
npm run lint              # eslint
node scripts/e2e.mjs http://localhost:8082      # browser smoke test (needs a server)
node scripts/offline-test.mjs http://localhost:8082  # offline/PWA test
node scripts/visual.mjs http://localhost:8082        # seeded screenshots with data
npm run icons             # regenerate app icons (Playwright → PNGs)
```

If the app is served on a port other than 8081/8082, pass the URL to the test
scripts.

## Deploy (Cloudflare Workers)

The worker is named `iron` and serves `dist/` with SPA fallback
(`wrangler.jsonc`). One-time login:

```bash
npx wrangler login
```

Then:

```bash
npm run deploy            # expo export -p web && wrangler deploy
```

## Install on iPhone

Open the deployed URL in **Safari** → Share → **Add to Home Screen**. It runs
full-screen, works offline, and shows an “UPDATE READY” banner after deploys.

## Notes / tradeoffs

- **Auth + RLS.** The app signs in one account; row-level security scopes every
  row to that user and the anon role has no table access. The session persists
  on the device, so login is one-time.
- Writes are optimistic: they land locally first (zustand + localStorage) and go
  out through an outbox; sync merges per date, last write wins, with tombstones
  for deletes. Schedule selection and custom schedules sync as one last-write-wins
  `plan_state` document.
- Events are keyed by calendar date, so switch schedules at a phase boundary
  (Complete program / Start) if you want past days to keep their original plan.
  Editing a preset mid-run forks a custom copy and updates today's plan
  immediately.
- `npx expo install --check` flags `react-native@0.88.0` (SDK 58 pins `0.88.0-rc.x`).
  The web build is unaffected; run `npx expo install --fix` only if you start
  doing native builds.
- Workout descriptions are one-line summaries (P90X3 is video-led); the app is
  display-only for workout content.

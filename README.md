# IRON — P90X3 Classic tracker

A single-user workout tracker PWA: the P90X3 Classic 13-week schedule as a queue
you work through day by day, a calendar of what actually happened, and a
bodyweight log. Black + neon design, installable to the iPhone home screen, and
offline-capable.

Built with Expo (SDK 58) + expo-router + TypeScript on the front, Supabase
(no auth — single dataset) for storage, and Cloudflare Workers for hosting.

## How the queue works

The schedule is not tied to calendar dates. It's an ordered queue of 91 plan
days (13 weeks × 7):

- **Done** — the plan advances.
- **Skip → carry over** — the same workout stays in the queue for tomorrow.
- **Skip → drop it** — the plan advances past it (today still logs as skipped).
- **Missed days** (nothing logged) show on the calendar but don't advance the queue;
  fix them later and the queue re-derives automatically.
- After day 91 (Fit Test) the plan restarts from day 1.
- **Rest or Dynamix** days: “Done” means you rested *or* did the optional workout;
  skips on rest days never carry.

## Dates & timezone

Day keys (`YYYY-MM-DD`) are always the **device's local calendar date** — for this
setup, `America/Toronto`. The day rolls over at local midnight, never at UTC
midnight, so a late-evening workout still counts as that day. Sync timestamps are
UTC instants used only for last-write-wins merging, so they are
timezone-independent.

## Setup

Requires **Node 22+**.

```bash
npm install
cp .env.example .env   # fill in your Supabase project URL + publishable key
```

Create the tables by pasting `supabase/schema.sql` into
Supabase Dashboard → SQL Editor → Run. (Without it the app still works
locally; the sync indicator just shows an error.)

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

- **No auth by design.** Anyone with the URL and the Supabase publishable key
  can read/write the two tables. Keep the URL to yourself.
- Writes are optimistic: they land locally first (zustand + localStorage) and go
  out through an outbox; sync merges per date, last write wins, with tombstones
  for deletes.
- `npx expo install --check` flags `react-native@0.88.0` (SDK 58 pins `0.88.0-rc.x`).
  The web build is unaffected; run `npx expo install --fix` only if you start
  doing native builds.
- Workout descriptions are one-line summaries (P90X3 is video-led); the app is
  display-only for workout content.

# Build brief for the coding agent: multistreaming SaaS

> **How to use this file**
> 1. Put this whole `replica/` folder at the root of an empty project
>    (`ANTIGRAVITY.md`, `recon.md`, `features.csv`, `architecture.md`, `schema.sql`).
> 2. Open the project in Antigravity and give the agent this prompt:
>    **"Read replica/ANTIGRAVITY.md and build Milestone 1. Stop when its acceptance checks pass and show me."**
> 3. Then ask for each next milestone the same way, one at a time.

---

## 0. Rules for the agent (read first)

1. **Clean-room build.** This app has the *features and flows* of a multistreaming
   product (OneStream Live). Do **not** use the name "OneStream", its logo, copy,
   colours, illustrations, music, or anything fetched from its site or app.
   Write all UI text yourself. Do not call any of its endpoints.
2. The app name is a placeholder: **`APP_NAME` = "Castwave"**. Keep it in one
   constant (`src/config/brand.ts`) so it can be renamed in one place.
3. **Source of truth:** `replica/schema.sql` for the database, `replica/architecture.md`
   for stack, routes and jobs, `replica/recon.md` for screens (S01–S35) and flows
   (F01–F12), `replica/features.csv` for scope. If this brief and those files
   disagree, ask me.
4. **One milestone at a time.** Finish it, run the checks, show me, wait.
5. Never commit secrets. Every secret goes in `.env.local` and is listed in `.env.example`.
6. Platform tokens and stream keys are **encrypted at rest** and **never sent back
   to the browser** after they are saved.
7. Every DB query from the web app goes through `forWorkspace(session)` (section 4).
   No query may read or write another workspace's rows.
8. Write tests as you go (Vitest for logic, Playwright for flows). A milestone is not
   done until its tests pass.
9. Keep it simple: one Next.js app, one worker program, one Postgres database.
   No microservices, no Kubernetes.

---

## 1. What we are building

A web app where a creator picks a **source** (a browser studio, an encoder like OBS,
or an uploaded video), picks **destinations** (YouTube, Facebook, Twitch, any custom
RTMP server…), then **goes live now or schedules it**. The server receives one
stream and sends it to every destination at the same time.

Plans gate the limits (destinations, quality, storage, stream length, seats).

---

## 2. Stack (do not change without asking)

| layer | choice |
| --- | --- |
| web | Next.js (App Router) + TypeScript, server actions, route handlers |
| UI | Tailwind CSS + shadcn/ui, light and dark mode, lucide icons |
| DB | Postgres on Supabase, Drizzle ORM (schema from `replica/schema.sql`) |
| auth | Supabase Auth: email + password, magic link, Google |
| files | Cloudflare R2 (S3 API), browser → R2 multipart presigned uploads |
| payments | Stripe Checkout, Billing, Customer Portal |
| email | Resend + React Email |
| validation | zod on every action input |
| media server | MediaMTX (RTMP, RTMPS, SRT, WHIP ingest) |
| relay | Node worker + ffmpeg (fan-out to N RTMP outputs) |
| studio | LiveKit Cloud (rooms) + LiveKit Egress (RoomComposite → RTMP) |
| jobs | pg-boss, running inside the worker |
| realtime | Supabase Realtime |
| hosting | Vercel (web), a VM for MediaMTX + worker (Docker Compose), LiveKit Cloud |

Look up current docs for each library before using its API.

---

## 3. Repository layout

```
/
├─ replica/                  # the specs (this folder) – read-only
├─ apps/
│  ├─ web/                   # Next.js app
│  │  ├─ src/app/(auth)/     # sign-in, sign-up, invite accept
│  │  ├─ src/app/(app)/      # logged-in shell: home, streams, content, destinations…
│  │  ├─ src/app/studio/     # studio room UI
│  │  ├─ src/app/render/     # composite page loaded by LiveKit Egress
│  │  ├─ src/app/embed/      # public stream player
│  │  ├─ src/app/api/        # oauth, stripe webhook, media auth + events, livekit token
│  │  ├─ src/server/         # actions, forWorkspace, limits, crypto, platform clients
│  │  └─ src/components/     # UI components
│  └─ worker/                # Node: pg-boss jobs, relay (ffmpeg), chat pollers, imports
├─ packages/
│  ├─ db/                    # Drizzle schema + migrations (generated from schema.sql)
│  └─ shared/                # zod schemas, plan limits helpers, types
├─ infra/
│  ├─ docker-compose.yml     # mediamtx + worker (+ local postgres for dev)
│  └─ mediamtx.yml
├─ .env.example
└─ package.json              # pnpm workspaces
```

---

## 4. Core rules in code

**Workspace scoping** (`apps/web/src/server/db.ts`):

```ts
export async function forWorkspace(minRole: 'cohost' | 'admin' | 'owner' = 'cohost') {
  const user = await requireUser();                 // from Supabase session
  const m = await getMembership(user.id, activeWorkspaceId());
  if (!m || rank(m.role) < rank(minRole)) throw new Forbidden();
  return { user, workspaceId: m.workspaceId, role: m.role, plan: await getEffectivePlan(m.workspaceId) };
}
// every query: .where(eq(table.workspaceId, ctx.workspaceId))
```

**Plan limits** (`packages/shared/limits.ts`): one function per limit, reading
`plans` + `workspace_addons`. Limits that count rows (destinations, scheduled
streams on Free, seats, storage) run inside a transaction that first calls
`select pg_advisory_xact_lock(hashtext($workspaceId))`.

| plan | dest | quality | seats | storage | pre-recorded max | live session max | keys | guests | scheduled |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| free | 2 | 720p | 1 | 1 GB | 15 min | 1 h | 1 | 4 | 3 |
| basic | 5 | 720p | 1 | 5 GB | 1 h | 2 h | 1 | 6 | ∞ |
| standard | 10 | 1080p | 4 | 20 GB | 3 h | 6 h | 2 | 10 | ∞ |
| professional | 30 | 1080p | 6 | 50 GB | 8 h | 10 h | 5 | 12 | ∞ |
| enterprise | 50 | 1080p | 10 | 150 GB | 20 h | 20 h | 10 | 16 | ∞ |

Free: RTMP ingest only, watermark on output. Scheduling up to 60 days ahead.
Feature flags per plan are in the `plans.features` column of `schema.sql`.

**Secrets:** `encrypt()/decrypt()` with AES-256-GCM, key from `ENCRYPTION_KEY`.

**Times:** store UTC `timestamptz` + the IANA timezone the user picked. Recurrence
adds days/weeks in that timezone (wall-clock time survives DST).

---

## 5. Environment variables (`.env.example`)

```
APP_URL=http://localhost:3000
DATABASE_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
ENCRYPTION_KEY=                 # 32 bytes base64
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
RESEND_API_KEY=
MEDIA_SHARED_SECRET=            # MediaMTX/worker -> web hooks
MEDIA_PUBLIC_HOST=              # e.g. ingest.example.com
LIVEKIT_URL=
LIVEKIT_API_KEY=
LIVEKIT_API_SECRET=
GOOGLE_CLIENT_ID=               # YouTube + Drive
GOOGLE_CLIENT_SECRET=
FACEBOOK_APP_ID=
FACEBOOK_APP_SECRET=
TWITCH_CLIENT_ID=
TWITCH_CLIENT_SECRET=
```

---

## 6. Screens to build (IDs from recon.md)

Shell **S03**: left sidebar — Home, Instant Studio, Streams, My Content,
*Destinations* (Social Platforms, Custom Websites, Stream Players),
*Management* (My Team, Stream Keys), Help. Top bar — **Create** menu, notifications
bell, avatar menu (Profile, Billing, Sign out), light/dark toggle. Mobile: sidebar
becomes a drawer.

| ID | screen | must show |
| --- | --- | --- |
| S01 | Sign in / up | email+password, magic link, Google, errors |
| S02 | Home | Instant Studio card (Enter, Customize link, Copy); 3 source cards: Studio, Encoder, Pre-recorded |
| S04 | Create menu | Studio, Encoder, Pre-recorded, 24/7 (locked badge if plan lacks it) |
| S05–S07 | Social Platforms | connected list with status; Add Platform grid; Custom RTMP form; "n of max" counter |
| S08 | Streams | tabs Upcoming / Past; rows: title, source icon, destination avatars, time in user's zone, status badge |
| S09 | Stream detail | per-destination status + errors, edit, cancel (one / series), delete |
| S10–S13 | Pre-recorded wizard | 1 Video (Device / Library / Cloud) → 2 Destinations → 3 Details (title, description, thumbnail, loop, captions, advanced) → 4 Schedule (now/later, date, time, timezone, Repeat: every N days/weeks × occurrences) → **Schedule Broadcast** |
| S14 | Encoder / Stream Keys | server URL + key per protocol, copy buttons, masked key with reveal, signal light (waiting / receiving), destinations, Go Live / Schedule |
| S15–S25 | Studio | lobby with device check; top bar (name, Set Destinations, Schedule, Go Live + 720/1080); stage with layouts; left: scenes, intro/outro, instant overlays; bottom: mic, cam, share screen, add media, settings; right rail: Attendees, Live Chat, Private Chat, Setup (Design / Media / Banners / Tickers), Script, Live Sales; guest join page; end screen with Download Recording |
| S26 | My Content | grid/list, storage meter, upload, play, download, delete |
| S27–S28 | Stream Players | list, editor with live preview, options, password, allowed domains, Copy Embed Code |
| S29 | Custom Websites | subdomain, custom domain, title, branding, password |
| S30 | My Team | members, invite modal (email, role), resend/revoke/remove, seat counter |
| S31 | Profile / settings | name, avatar, password, delete account |
| S32 | Billing | plan cards, monthly/yearly toggle, add-ons, Manage billing (Stripe portal) |
| S33 | Upgrade modal | appears on any locked action, names the plan needed |
| S34 | Notifications | dropdown, unread dot |
| S35 | Public player / site | video (HLS), chat, password gate, "offline" state |

Every list needs an **empty state** with one clear action, a **loading** skeleton
and an **error** state. Every limit needs an **at-limit** state that opens S33.

---

## 7. Milestones

Build in this order. Each one ends with the checks listed; show me the result.

### Milestone 1 — Vertical slice (pre-recorded to custom RTMP)

Goal: sign up → add a custom RTMP destination → upload a video → schedule it →
it goes live on time → it shows as Ended.

Tasks
- [ ] pnpm monorepo, Next.js app, Tailwind + shadcn, lint, Vitest, Playwright.
- [ ] `packages/db`: Drizzle schema matching `replica/schema.sql`; migration; plan seed.
- [ ] Supabase Auth; on first sign-in create workspace (free), owner membership,
      1 stream key, Instant Studio room, default studio setup.
- [ ] App shell S03, Home S02 (cards can link to "coming soon" except Pre-recorded).
- [ ] S05 + S07: custom RTMP destinations (encrypted key), plan counter.
- [ ] R2 multipart upload from the browser; `media.probe` job (ffprobe) sets duration.
- [ ] S10–S13 wizard (Device + Library sources only; no repeat yet); validation:
      length ≤ plan, ≤ 60 days ahead, Free ≤ 3 scheduled, destinations ≤ plan.
- [ ] S08 + S09.
- [ ] `infra/docker-compose.yml`: MediaMTX + worker + local Postgres for dev.
- [ ] Worker: pg-boss; `scheduler.tick` (every 5 s, claim with `for update skip locked`),
      `stream.start` (`ffmpeg -re` from a signed R2 URL into MediaMTX path `s/<streamId>`),
      `relay.run` (ffmpeg reads the path, scales to ≤ plan height, `tee` muxer to all
      destinations with `onfail=ignore`), `stream.finish`. Heartbeat every 10 s.
- [ ] Supabase Realtime updates the status badge live.

Checks
- [ ] A second local MediaMTX (or `ffplay rtmp://…`) acts as the "destination" and
      receives the stream within 10 s of the scheduled time.
- [ ] Killing one destination does not stop the others.
- [ ] A Free user cannot schedule a 4th stream or a 16-minute video (clear message + S33).
- [ ] Playwright: sign up → schedule → status goes Scheduled → Live → Ended.
- [ ] A test proves user A cannot read user B's stream by id.

### Milestone 2 — Encoder streaming (OBS)

- [ ] S14 Stream Keys: create / rotate / delete within plan count.
- [ ] MediaMTX `authMethod: http` → `POST /api/media/auth` (check key, plan protocol,
      bandwidth); path ready / not ready hooks → `POST /api/media/events`.
- [ ] Signal light on S14 in realtime; Go Live starts the relay; End stops it.
- [ ] Session capped at plan's live max; `one_live_per_key` respected.
Checks: OBS (or `ffmpeg -re -i test.mp4 -f flv rtmp://…/<key>`) → destination receives it;
wrong key is refused; Free over RTMPS/SRT is refused.

### Milestone 3 — Real platforms

- [ ] OAuth for YouTube, Facebook (pages), Twitch; tokens encrypted; refresh job.
- [ ] `stream.prepare` at T-90 s: YouTube liveBroadcast + liveStream + bind,
      Facebook live video, Twitch ingest; per-destination status and errors in S09.
- [ ] `stream.finish` ends broadcasts; "delete VOD after" option.
- [ ] Expired token → destination marked expired, email + notification.
Checks: a scheduled test stream appears on a private/unlisted YouTube broadcast and ends cleanly.

### Milestone 4 — Plans and billing

- [ ] Stripe products/prices for the 5 plans (monthly + yearly) and 5 add-ons.
- [ ] S32, Checkout, Customer Portal (cancel, pause), webhook with `stripe_events` dedupe.
- [ ] Every limit read from the effective plan; S33 everywhere a limit hits.
- [ ] Bandwidth metering (`usage_periods`) and cut-off at the cap; Free watermark.
Checks: upgrade in Stripe test mode lifts the destination limit at once; webhook replay is harmless.

### Milestone 5 — Browser studio

- [ ] LiveKit token route (host / cohost / guest by invite token; guest count by plan).
- [ ] S15 lobby, S16 room, S23 guest join, S19 attendees, screen share, layouts, portrait.
- [ ] `/render/:room` composite page (stage + logo + banner + ticker + chat-on-screen);
      `studioGoLive` starts RoomComposite Egress → RTMP into MediaMTX `s/<streamId>`
      (so the same relay sends it out); optional file output for recording.
- [ ] Recording → R2 → My Content; recording-only mode; S24 Download Recording.
- [ ] Instant Studio permanent link + custom slug (lowercase, digits, hyphens).
Checks: host + 1 guest live to 2 destinations; recording downloads as MP4.

### Milestone 6 — Should-haves

Repeat streams (series), loop, thumbnails, Google Drive import, RTMPS/SRT/WHIP,
studio Setup panel (brand colour, font, presets, logos, backgrounds, music, banners,
tickers), private chat, **unified chat** (YouTube, Twitch, Facebook pollers with
dedupe), Stream Players + public embed (HLS from MediaMTX), My Team + invites,
add-ons, notifications, LinkedIn.

### Milestone 7 — Could-haves

Captions (SRT burn-in), playlists, 24/7 loop streams, YouTube advanced options
(DVR, made for kids, monetization, 360), Dropbox / OneDrive / Zoom import,
teleprompter, Live Sales cards + QR, multiple cameras, custom websites with custom
domains, backup stream key, viewer counts.

Full list with priorities: `replica/features.csv`. Mark a row's `clone` column
`yes` when it ships.

---

## 8. Definition of done (every milestone)

- `pnpm lint && pnpm typecheck && pnpm test && pnpm e2e` pass.
- No secret in the repo; `.env.example` updated.
- Every new screen has empty, loading, error and at-limit states, works in dark
  mode and at 375 px wide, and is keyboard-usable with visible focus.
- New server actions validate input with zod and go through `forWorkspace`.
- `README.md` says how to run web, worker and MediaMTX locally.

## 9. Out of scope

Mobile apps; OneStream's brand, copy, assets and music; any platform without a
public API (use custom RTMP for those); the affiliate programme.

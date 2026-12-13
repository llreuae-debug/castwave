# Architecture: {{your app}} (a rebuild of OneStream Live's core features)

Reads: `recon.md` (screens S01-S35, flows F01-F12), `features.csv`.
SQL: `schema.sql` (25 tables, loads clean on Postgres 16, constraints tested).
Date: 2026-12-13

## Shape of the system

```
                    ┌──────────────── Vercel ────────────────┐
 browser ──────────▶│ Next.js app: UI, server actions, API,  │──▶ Stripe, Resend
                    │ OAuth callbacks, webhooks in            │──▶ YouTube/FB/Twitch... APIs
                    └───────┬───────────────────────┬────────┘
                            │ Postgres (Supabase)    │ LiveKit Cloud (studio rooms)
                            ▼                        ▼
 OBS ─RTMP/SRT/WHIP─▶ ┌──────────── media node(s) (Hetzner/Fly) ───────────┐
                      │ MediaMTX  ── path ingest/<key> or s/<stream_id>    │
 LiveKit Egress ─RTMP▶│    │ hook: on publish -> POST /api/media/auth      │
 (studio composite)   │    │ hook: runOnReady/Unavailable -> relay worker  │
 R2 video ─ffmpeg -re▶│    ▼                                               │
 (pre-recorded)       │ relay worker (Node + ffmpeg): one input,           │──▶ N RTMP(S) destinations
                      │ transcode to plan height, tee to N outputs,        │
                      │ meter bytes, enforce caps; pg-boss scheduler;      │
                      │ chat pollers                                       │
                      └────────────────────────────────────────────────────┘
```

One rule makes the media side simple: **every source ends up as one stream in a
MediaMTX path**, and one relay process per stream fans it out. Encoder, studio
and pre-recorded differ only in how media gets into the path.

## Stack

| layer | choice | why |
| --- | --- | --- |
| web | Next.js (App Router) + TypeScript | server actions for forms, route handlers for webhooks and OAuth; one codebase |
| styling | Tailwind + tokens from /replica-design | fast, consistent; light/dark is a requirement (S03) |
| database | Postgres on Supabase | one database for app and workers; Realtime channels for live status and chat |
| ORM | Drizzle | typed SQL, migrations from `schema.sql`, works in both Vercel and the worker |
| auth | Supabase Auth (email + password, magic link, Google) | same project as the DB; guests in the studio need no account |
| payments | Stripe Checkout + Billing + Customer Portal | monthly/yearly prices, add-ons as subscription items, pause and cancel built in |
| email | Resend | invites, stream failed, destination expired, receipts |
| files | Cloudflare R2, presigned multipart uploads | video files are big and are read back by the workers: R2 has no egress fees |
| ingest + relay | MediaMTX + ffmpeg, Node "relay worker", on 1+ VMs (Hetzner for bandwidth price, Fly to start) | MediaMTX takes RTMP, RTMPS, SRT and WHIP, delegates publish auth to our HTTP endpoint (`authMethod: http`) and runs a hook when a stream appears or disappears; ffmpeg does transcode and fan-out |
| browser studio | LiveKit Cloud: rooms (WebRTC) + RoomComposite Egress with a custom template page | guests by link, screen share, server-side composite; Egress can add and remove RTMP outputs while running |
| jobs | pg-boss (Postgres queue) inside the relay worker | go-live must fire on the second, not on a 1-minute cron; no extra service |
| realtime | Supabase Realtime (broadcast + postgres changes) | stream status badges, encoder "receiving" light, unified chat, notifications |
| hosting | Vercel (web) + media VMs + LiveKit Cloud + Supabase | everything managed except the media node, which has to be a long-running process |

No microservices: one Next.js app, one worker program (scheduler, relay, chat
pollers, imports, all as pg-boss queues), one database.

## Schema

Tables: 25 (see `schema.sql`). Access rules: **data-layer checks**. RLS is on for
every table with no policies, so the browser's anon key reads nothing; every
read and write goes through `db.forWorkspace(session)` which adds
`workspace_id = $ws` and checks the role. Workers use the service role.

| area | tables |
| --- | --- |
| accounts | users, workspaces, memberships, invitations, plans, workspace_addons, usage_periods, stripe_events |
| destinations | destinations, cloud_connections |
| library | media_items |
| streaming | stream_keys, streams, stream_recurrences, playlist_items, stream_destinations, stream_sessions |
| studio | studio_rooms, studio_setups, banners, products |
| outputs | stream_players, websites |
| engagement | chat_messages, notifications |

Decided `on delete` rules worth knowing:
- deleting a workspace cascades everything; deleting a user who owns a workspace is **restricted** (transfer or delete the workspace first).
- deleting a destination keeps past `stream_destinations` rows (`set null`) so history survives.
- deleting a video used in a playlist is **restricted**; the UI says which streams use it.

Hard constraints in the database, not the UI:
- one live stream per stream key: `one_live_per_key` partial unique index.
- an encoder stream must have a key, a studio stream a room: `source_fields` check.
- one destination row per stream per account: `one_row_per_dest`.
- one open session per stream: `one_open_session` (a double-fired relay can't start twice).
- one Instant Studio per workspace, slugs unique and lowercase-hyphen only.
- chat dedupe on `(stream_id, platform, external_id)`: pollers can re-read safely.

Limits that span rows (destinations per plan, Free's 3 scheduled streams, seats,
storage) are checked in a transaction that first takes
`pg_advisory_xact_lock(hashtext(workspace_id))`, so two tabs can't both take
the last slot.

## API

Server actions unless a path is given. "member" = any role, "admin" = owner or admin.
All inputs validated with zod; every action checks plan limits from `plans` + add-ons.

### F01 sign up and connect a platform (S01, S02, S05-S07)

| method path | does | who | input | output |
| --- | --- | --- | --- | --- |
| `signUp` / `signIn` (Supabase) | create user; trigger creates workspace (Free), owner membership, 1 stream key, Instant Studio room, default setup | public | email, password or Google | session |
| `GET /api/oauth/:platform/start` | redirect to platform consent with state + PKCE | admin | platform | 302 |
| `GET /api/oauth/:platform/callback` | exchange code, list channels/pages, store encrypted tokens | admin | code, state | redirect to S05 or page picker |
| `connectPage` | pick which Facebook page / YouTube channel becomes a destination | admin | platform, external_id | destination |
| `addCustomRtmp` | add RTMP target, test URL format | admin | name, rtmp_url, stream_key | destination |
| `disconnectDestination` | revoke token where the API allows, mark disconnected | admin | id | ok |
| `listDestinations` | for S05, S11, S17 with plan counter | member | – | destinations, used/max |

### F02/F03 pre-recorded stream (S10-S13, S08, S09)

| method path | does | who | input | output |
| --- | --- | --- | --- | --- |
| `createUpload` | check storage quota, create media_item, return R2 multipart presigned URLs | member | filename, size, mime | media_id, parts |
| `completeUpload` | finish multipart; enqueue `media.probe` | member | media_id, etags | media_item |
| `importFromCloud` | enqueue `media.import` from Drive/Dropbox/OneDrive/Zoom | member | provider, file_id | media_item (importing) |
| `GET /api/cloud/:provider/callback` | store cloud OAuth tokens | member | code | redirect |
| `listCloudFiles` | browse provider folders for the picker | member | provider, folder | files |
| `createStream` | create draft with source, media/playlist, destinations, details | member | see S10-S12 | stream |
| `scheduleStream` | validate length vs plan, ≤60 days ahead, Free cap 3, destinations ≤ max; status=scheduled; if recurring create series rows | member | stream_id, now or at+timezone, recurrence | stream(s) |
| `updateStream` / `cancelStream` / `deleteStream` | edit while scheduled; cancel one or the whole series | member | id, scope (one, series) | stream |
| `listStreams` | S08 upcoming / past with cursor paging | member | tab, cursor | streams |
| `getStream` | S09 with per-destination status | member | id | stream + destinations + sessions |

### F04 encoder (S14)

| method path | does | who | input | output |
| --- | --- | --- | --- | --- |
| `listStreamKeys` / `createStreamKey` / `rotateStreamKey` / `deleteStreamKey` | manage keys within plan count; backup key on Enterprise | admin | name | key + server URLs per protocol |
| `createEncoderStream` | draft stream bound to a key; go live now or schedule | member | key_id, details, destinations | stream |
| `POST /api/media/auth` | MediaMTX publish auth: key exists, workspace not over bandwidth, protocol allowed on plan, a stream is waiting on this key (or auto-create "Untitled live") | media node (shared secret + IP allowlist) | MediaMTX auth payload | 200 / 401 |
| `POST /api/media/events` | path ready / not ready from MediaMTX hooks; sets `last_seen_at`, broadcasts "receiving" | media node | path, event | ok |
| `goLive` | for encoder/studio: start relay now that signal is present | member | stream_id | stream (starting) |
| `endStream` | stop relay, end platform broadcasts | member | stream_id | stream (ending) |

### F05/F06/F07 studio (S15-S25)

| method path | does | who | input | output |
| --- | --- | --- | --- | --- |
| `createStudioStream` | new room + stream (Studio Livestream), optional schedule | member | title, scheduled_at? | room, stream |
| `GET /api/studio/:room/token` | LiveKit access token: host/cohost from membership, guest from invite token; enforces guest count | member or guest with invite | room, name | jwt |
| `setInstantSlug` / `regenerateInviteLink` | change link; old one stops at once | admin | slug | room |
| `updateStage` | layout, frame, orientation, on-stage list, active banner, shared media; broadcast to room + template page | host, cohost | patch | room.stage |
| `setDestinations` (studio) | Broadcast to panel; auto_record toggle | host | ids, auto_record | stream |
| `studioGoLive` | start RoomComposite Egress with `custom_base_url` = our `/render/:room` page, RTMP output = MediaMTX `s/<stream_id>`; plus file output if auto_record or recording-only | host | stream_id, quality | stream |
| `studioEnd` | stop egress; recording lands in R2 → media_item kind=recording | host | stream_id | download URL |
| `GET /render/:room` | the composite page Egress loads: stage, logos, banners, tickers, chat-on-screen | Egress only (signed token) | – | HTML |
| setups/banners/products CRUD | S18, S22 | member | … | … |
| `sendPrivateChat` | studio backchannel | host, guest | text | message |

### F08 players and websites (S27-S29, S35)

| method path | does | who | input | output |
| --- | --- | --- | --- | --- |
| player CRUD + `regenerateEmbed` | S28 | admin | options | player, embed code |
| website CRUD + `verifyDomain` | S29; custom domain via Vercel Domains API | admin | subdomain, domain | website |
| `GET /embed/:token` | public player: HLS from the media node for the live stream targeting this player; password gate, `frame-ancestors` from allowed_domains | public | password? | HTML |
| `GET /w/:subdomain` (+ custom host via middleware) | public website page | public | – | HTML |

### F09 team, F10 billing, F11 chat, settings

| method path | does | who | input | output |
| --- | --- | --- | --- | --- |
| `inviteMember` / `revokeInvite` / `removeMember` / `changeRole` | seat check, email via Resend | admin (owner for owner changes) | email, role | invitation |
| `GET /invite/:token` | accept; create account if needed | public | token | redirect |
| `createCheckout` | Stripe Checkout for plan + period | owner | plan, period | URL |
| `openBillingPortal` | Stripe portal: card, invoices, cancel, pause | owner | – | URL |
| `addAddon` / `removeAddon` | change subscription item quantity | owner | kind, qty | workspace |
| `POST /api/stripe/webhook` | update plan, status, add-ons, period end | Stripe (signature) | event | 200 |
| `markChatShown` | show a viewer comment on screen | host | message_id | ok |
| `listNotifications` / `markRead` | S34 | member | – | list |
| `updateProfile` / `deleteAccount` | S31; delete cascades per rules above | self | … | ok |

Routes and actions: about 60.

Webhooks in: Stripe (`checkout.session.completed`, `customer.subscription.*`,
`invoice.payment_failed`); MediaMTX auth and path events; LiveKit
`egress_ended` / `room_finished`; YouTube/Twitch (EventSub) where offered for
stream state.
Webhooks out: none in v1 (a "stream started" webhook is a could).

Jobs (pg-boss, in the relay worker):

| job | when | does |
| --- | --- | --- |
| `scheduler.tick` | every 5 s | claim due streams: `update streams set status='starting' where status='scheduled' and scheduled_at <= now() + interval '90 seconds' ... for update skip locked returning` |
| `stream.prepare` | per stream, T-90 s | refresh tokens; create platform broadcasts (YouTube liveBroadcast+liveStream bind, Facebook live_videos, Twitch ingest from user's key); mark each destination ready or failed |
| `stream.start` | at scheduled_at | pre-recorded: `ffmpeg -re` from R2 (signed URL) → MediaMTX path; relay starts on path ready |
| `relay.run` | on path ready | ffmpeg: input from MediaMTX, scale to ≤ plan height, tee to every ready destination (`onfail=ignore` so one bad output doesn't kill the rest); report bytes every 10 s; kill at `max_end_at` or bandwidth cap |
| `stream.finish` | on path gone or cap | end platform broadcasts (transition to complete, delete VOD if asked), close session, write usage, notify |
| `series.next` | when an occurrence ends | nothing to do if occurrences were pre-created; keeps series edits consistent |
| `chat.poll` | every 3-5 s per live stream | YouTube liveChatMessages (respect `pollingIntervalMillis`), Twitch IRC/EventSub, Facebook comments; insert with dedupe; broadcast |
| `media.probe` | after upload | ffprobe duration/size/codec; reject >plan length on use, not on upload; fix moov atom if needed |
| `media.import` | on request | stream from Drive/Dropbox/OneDrive/Zoom into R2 multipart |
| `tokens.refresh` | hourly | refresh expiring OAuth tokens; mark expired and notify |
| `usage.rollup` | hourly | sum sessions into `usage_periods`; warn at 80% |
| `cleanup` | daily | expire invites, prune chat >30 days, delete orphan uploads >24 h, reconcile `storage_used_bytes` |

## The parts that bite

- **time zones**: store `scheduled_at` in UTC plus the IANA zone the user picked. Recurrences add days/weeks in that zone (Temporal / date-fns-tz), so a weekly 9:00 stays 9:00 across DST. Show times in the viewer's zone with the zone name.
- **idempotency**: Stripe events dedupe on `stripe_events.id`; MediaMTX hooks can repeat, so session start is guarded by `one_open_session`; chat by `chat_dedupe`; the scheduler claims with `skip locked`.
- **races**: two tabs scheduling the 4th Free stream, two admins taking the last seat or destination slot: advisory lock per workspace + count inside the transaction. Two encoders on one key: `one_live_per_key`.
- **platform APIs**: YouTube Data API quota (10k units/day default; creating a broadcast costs ~100s): request a quota raise early. New YouTube channels need 24 h before live is enabled: detect and show it. Facebook needs app review for `publish_video`; LinkedIn Live and TikTok/Instagram live need partner approval: ship them as custom RTMP first.
- **bandwidth and cost**: 1080p at 6 Mbps to 10 destinations is ~27 GB/hour of egress. Price the media node on unmetered or cheap egress (Hetzner), meter per workspace, cut at the plan cap. Use `-c copy` when the input already fits the plan, transcode only when it doesn't (CPU is the other cost).
- **media node failure**: a crashed relay must not leave streams "live". A heartbeat per session; the scheduler marks sessions with no heartbeat for 60 s as failed and notifies. Encoders reconnect on their own; pre-recorded restarts from the offset.
- **file sizes**: multipart uploads to R2 straight from the browser (never through Vercel, which caps request bodies); per-file cap by plan storage; probe server-side, don't trust the browser's MIME type.
- **secrets**: platform tokens and stream keys encrypted at rest (AES-GCM, key in env/KMS), never sent to the browser after save; show stream keys masked with a reveal button.
- **realtime**: per-stream Realtime channel for status, encoder signal and chat; studio stage state goes over LiveKit data messages so guests and the render page stay in sync.
- **search**: only the library and streams list need it: `ilike` on title with a trigram index later.
- **multi-tenancy**: every query through `forWorkspace`; tests that try to read another workspace's stream by id.
- **email deliverability**: Resend with SPF/DKIM on your domain before launch; invites are the only email that must arrive.
- **GDPR deletion**: account delete cascades in the DB and enqueues R2 deletes for the workspace prefix; Stripe customer kept for tax records only.
- **legal**: each platform's API terms (YouTube API Services Terms, Meta Platform Terms) apply to you as the developer; read them before you apply for access.

## Build order

1. **Vertical slice** (prove the pipeline): sign up → add a custom RTMP destination → upload a video → schedule it → it goes live on time on that destination → shows in Streams as ended.
   Screens S01, S02, S03, S05, S07, S08, S10-S13. Tables users, workspaces, memberships, plans, destinations, media_items, streams, stream_destinations, stream_sessions. Routes signUp, addCustomRtmp, createUpload, completeUpload, createStream, scheduleStream, listStreams; jobs scheduler.tick, stream.start, relay.run, stream.finish, media.probe. Media node with MediaMTX running.
2. **Must-haves** (by area):
   - encoder: S14, stream_keys, `/api/media/auth`, `/api/media/events`, goLive, endStream.
   - destinations: YouTube, Facebook, Twitch OAuth + stream.prepare (S05, S06).
   - plan enforcement everywhere + upgrade prompts (S33), Stripe checkout and webhook (S32).
   - studio basics: S15, S16, S17, S23, S24 with LiveKit rooms, egress to MediaMTX, recording to library.
   - library S26, stream detail S09, notifications S34 for failures.
3. **Should-haves**: repeat streams, loop, thumbnails, Google Drive import, RTMPS/SRT/WHIP ingest, multiple keys, studio branding/banners/layouts/media share (S18, S19), private chat, unified chat (S20), players (S27, S28, S35), team (S30), add-ons, pause/cancel, bandwidth metering, LinkedIn.
4. **Could-haves**: captions, playlists, 24/7 loops, YouTube advanced options, Dropbox/OneDrive/Zoom, teleprompter (S21), Live Sales (S22), multi-camera, custom websites (S29), backup key, viewer counts, other platforms.
5. **Fixes from /replica-entrepreneur**, once it has run.

# Recon map: OneStream Live (web app, app.onestream.live)

Scope: the whole logged-in web app as a clean-room rebuild of features and flows:
multistreaming from three sources (browser Studio, external encoder via RTMP/SRT/WHIP,
pre-recorded video), scheduling, destinations, media library, stream players,
custom websites, unified chat, team, plans and billing. The mobile apps are out of scope.
For: the user's own product, a rebranded multistreaming SaaS (name it with /replica-brand).
Date: 2026-12-13

> "100% replica" here means 100% of the **features and flows**. It does not mean
> OneStream's name, logo, copy, illustrations, built-in music or visuals, or code.
> Those belong to OneStream and stay out of the clone.

Method: public marketing pages and help center only. No login, no bundles, no
network capture. The app itself is JavaScript-rendered, so screen details below
come from help articles and button labels. Items marked **(verify)** should be
checked in the user's own account before /replica-build.

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | marketing home | https://onestream.live/ | pitch, nav, FAQ (formats, free limits) |
| 2 | pricing | https://onestream.live/pricing/ | 5 plans, add-ons, cancel/pause FAQ |
| 3 | multistreaming | https://onestream.live/multistreaming/ | core loop in 3 steps, destinations, plan table |
| 4 | studio | https://onestream.live/studio/ | studio features, guests per plan, roles |
| 5 | pre-recorded | https://onestream.live/pre-recorded/ | flow, per-plan durations, loop/repeat/playlist gates |
| 6 | external encoders | https://onestream.live/external-encoders/ | stream keys, protocols, session lengths |
| 7 | app login | https://app.onestream.live/auth/ | title "Sign In" only; JS-rendered **(verify)** |
| 8 | help center index | https://helpdesk.onestream.live/hc/knowledgebase/en/ | categories |
| 9 | home screen | https://helpdesk.onestream.live/hc/knowledgebase/articles/1774600154-understanding-the-one_stream-live-home-screen | sidebar, top bar, dashboard cards |
| 10 | schedule pre-recorded | https://helpdesk.onestream.live/hc/knowledgebase/articles/1774825849-how-to-schedule-a-pre_recorded-stream | step-by-step |
| 11 | advanced scheduling | https://helpdesk.onestream.live/hc/knowledgebase/articles/1770679437-advanced-scheduling-options-for-pre_recorded-streams | 360, delete VOD, DVR, Kids, monetization |
| 12 | recurring streams | https://helpdesk.onestream.live/hc/knowledgebase/articles/1770682878-how-to-set-up-recurring-streams-or-webinars | repeat every / interval / occurrences |
| 13 | connect platforms | https://helpdesk.onestream.live/hc/knowledgebase/articles/1771899050-how-to-connect-social-platforms-with-one_stream-live | Social Platforms > Add Platform > Connect |
| 14 | external encoders help | https://helpdesk.onestream.live/hc/knowledgebase/articles/1771900268-how-to-configure-external-encoders | server URL + key |
| 15 | team member | https://helpdesk.onestream.live/hc/knowledgebase/articles/1770724774-how-to-add-a-team-member | invite by email + role |
| 16 | stream player | https://helpdesk.onestream.live/hc/knowledgebase/articles/1770630727-how-to-set-up-the-stream-player | player options, embed code |
| 17 | my content | https://helpdesk.onestream.live/hc/knowledgebase/articles/1771898927-how-to-access-my-content-with-one_stream-live | library |
| 18 | studio walkthrough | https://onestream.live/blog/onestream-studio-walkthrough/ | full studio UI |
| 19 | instant studio | https://onestream.live/blog/how-to-go-live-instantly-with-onestream-live-studio/ | permanent link, custom slug rules |
| 20 | supported platforms | https://helpdesk.onestream.live/hc/knowledgebase/articles/1774606378-which-streaming-platforms-does-one_stream-live-support | full destination list (not yet read) |
| 21 | not yet read | /streaming-playlist/, /24-7-live-streaming/, /custom-websites/, /custom-rtmp-streaming/, /integrations/ | read before building those areas |
| 22 | user's own account | https://app.onestream.live/ | not used yet; best source for empty/error states |

Terms: if the user holds a OneStream account, check its Terms of Service for a
no-competing-use clause before driving it for recon. Until then, public sources only.

## Core loop

Pick a source (browser Studio, encoder, or a pre-recorded video), pick destinations,
then go live now or schedule; the cloud ingests one stream and relays it to every
connected platform at once.

## Screens

| ID | screen | route / how to reach | purpose | key components | states seen |
| --- | --- | --- | --- | --- | --- |
| S01 | Sign in / sign up | /auth | account access | email+password, social buttons **(verify)** | default, error **(verify)** |
| S02 | Home dashboard | sidebar Home | start anything | Instant Studio card (Enter Studio, Customize Link, Copy), 3 source cards: Studio Livestream, Encoder Streaming, Pre-recorded Stream | filled; empty (no streams) **(verify)** |
| S03 | App shell | always | navigation | top bar: Create menu, notifications, avatar menu, light/dark toggle; left sidebar: Home, Instant Studio, Streams, My Content, Destinations (Social Platforms, Custom Websites, Stream Players), Management (My Team, Stream Keys), Affiliate, Help | light, dark, mobile |
| S04 | Create menu | top bar Create | pick a source | menu: Livestream, Encoder Streaming, Pre-recorded Stream, 24-hour Stream | open, plan-locked item |
| S05 | Social Platforms | sidebar | connect destinations | list of connected accounts; Connect buttons (YouTube, Facebook, Twitch, Custom RTMP); Add Platform | empty, filled, expired token **(verify)**, limit reached |
| S06 | Add Platform modal | S05 Add Platform | choose a platform | grid of 45+ platforms, search **(verify)** | default |
| S07 | Custom RTMP form | S06 Custom RTMP | add any RTMP target | name, server URL, stream key | default, validation error |
| S08 | Streams list | sidebar Streams | scheduled and past streams | tabs or filter upcoming/past **(verify)**, rows with title, source, destinations, time, status | empty, filled |
| S09 | Stream detail | S08 row | one stream's info | status, destinations, edit, cancel, delete, recording link | scheduled, live, ended, failed |
| S10 | Pre-recorded step 1: Add Videos | S02 Pre-recorded Stream | choose video | source tabs: Device, Library (own storage), Cloud Storage (Google Drive, Dropbox, OneDrive, Zoom); upload progress | empty, uploading, too large, wrong format |
| S11 | Pre-recorded step 2: Destinations | wizard | pick targets | destination toggles, plan counter (n of max) | none connected, limit reached |
| S12 | Pre-recorded step 3: Details | wizard | stream metadata | title, description **(verify)**, thumbnail **(verify)**, captions (type or SRT), loop toggle, advanced (360/180, delete VOD after, DVR, YouTube Kids, monetization) | default, plan-locked options |
| S13 | Pre-recorded step 4: Schedule | wizard | when | Now / Later, date, time, timezone **(verify)**, Repeat Stream (repeats every N, Days/Weeks, occurrences), Schedule Broadcast | default, >60 days error, free 3-event cap |
| S14 | Encoder Streaming / Stream Keys | S02 or sidebar Stream Keys | encoder credentials | keys list, server URL + key with copy, protocol (RTMP, RTMPS, SRT, WHIP), backup key (Enterprise), set destinations, go live or schedule, "Connect Primary Stream" status | waiting for signal, receiving, live, key limit |
| S15 | Studio lobby | Enter Studio | device check before joining | name, title, camera/mic preview, device pickers | permission denied, no camera |
| S16 | Studio | /studio/:id | browser production room | top bar (session name, Set Destinations, Schedule Broadcast, Go Live + 720p/1080p), stage, layouts, left Scenes panel, bottom controls, right rail | pre-live, live, recording-only, paused, ended |
| S17 | Studio: Broadcast to panel | S16 Set Destinations | pick targets | auto-record toggle, account toggles + counter, Other Destinations (players, websites) | default, limit |
| S18 | Studio: Setup panel | S16 right rail | brand the show | tabs Design (color, font, style preset, names toggle), Media (backgrounds, music, logos, overlays), Banners, Tickers; setup switcher | default, upload too large |
| S19 | Studio: Attendees | right rail | guests | Invite Attendees, copy link, seat count, on-the-call list, move to stage/backstage **(verify)** | empty, full |
| S20 | Studio: Live Chat / Private Chat | right rail | unified viewer chat; backchannel | message list with platform badges, show comment on screen | empty, live |
| S21 | Studio: Script (teleprompter) | right rail | notes/prompter | text area, scroll speed **(verify)** | plan-locked (Pro+) |
| S22 | Studio: Live Sales | right rail | shoppable cards | product cards, QR codes | plan-locked (Pro+) |
| S23 | Guest join page | invite link | guest joins without account | name, device preview, join; optional auth (account, Google, LinkedIn, Facebook) | waiting for host, room full |
| S24 | Studio ended | after End Broadcast | wrap-up | Download Recording, back to dashboard | processing, ready |
| S25 | Instant Studio link editor | S02 Customize Link | permanent personal room | slug input (lowercase, digits, hyphens), save, regenerate | invalid slug, taken |
| S26 | My Content | sidebar | library | Videos & Recordings, uploads, storage meter, play/download/delete | empty, filled, storage full |
| S27 | Stream Players list | sidebar | embeddable players | + New Player, list | empty, filled |
| S28 | Stream Player editor | S27 row | configure player | name, preview, Player Options (controls, background, Dark/Light), chat on + position, password, restrict domains/users, Copy Embed Code, Regenerate | default |
| S29 | Custom Websites list + editor | sidebar | branded live page | subdomain/custom domain, page setup, password **(verify, not read)** | empty, filled |
| S30 | My Team | sidebar | team | member list, Invite Team Member modal (email, role), resend/cancel/remove | empty, seat limit |
| S31 | Account settings / profile | avatar menu | profile, password, delete account | forms | default |
| S32 | Billing / Plans | avatar menu | upgrade | plan cards, monthly/yearly toggle, add-ons, invoices, pause, cancel | free, paid, paused, past due |
| S33 | Upgrade prompt | any locked feature | upsell | modal naming the plan needed | default |
| S34 | Notifications | top bar bell | stream started/failed, invites | dropdown list | empty, unread |
| S35 | Public player / website view | embed or custom site | viewer watches | video, chat, password gate | offline, live, locked |

## Flows

```
F01 New user signs up and connects first platform
    S01 -> S02 -> S05 -> S06 -> (platform OAuth) -> S05
    happy path clicks: ~5 plus the OAuth consent
    edge: OAuth denied, YouTube live not enabled yet (up to 24 h), account already linked

F02 Schedule a pre-recorded stream (the core loop)
    S02 -> S10 -> S11 -> S12 -> S13 -> S08
    happy path clicks: 7 (Pre-recorded, Add Videos, pick, Continue, toggle dest, Continue, Continue, Schedule Broadcast)
    edge: file over plan length (Free 15 min), wrong format, storage full, >60 days ahead,
          Free already has 3 scheduled, destination token expired at go-live time

F03 Recurring stream
    F02 + S13 Repeat Stream on (every N Days/Weeks, M occurrences)
    edge: Standard+ only; edit one vs all occurrences (verify)

F04 Go live from OBS
    S02 Encoder Streaming -> S14 copy server+key -> set destinations -> start OBS -> S14 shows receiving -> Go Live
    happy path clicks: ~5
    edge: wrong key, no signal, bitrate too high for plan resolution, session hits plan cap (Free 1 h)

F05 Live show in browser Studio with a guest
    S02 Studio Livestream -> S15 -> S16 -> S19 invite -> guest S23 -> S17 destinations -> Go Live -> End Broadcast -> S24
    happy path clicks: ~8
    edge: camera denied, guest seats full, guest bad network, recording-only mode

F06 Instant Studio
    S02 Enter Studio -> S15 (name, title) -> S16 -> S17 -> Go Live
    edge: no scheduling; changing slug kills old link

F07 Brand the studio
    S16 -> S18 set color, font, logo, background, banner, ticker -> show on stage

F08 Embed a stream on a website
    S27 -> + New Player -> S28 -> pick player in S17/S11 Other Destinations -> paste embed -> S35
    edge: password protected, domain not allowed

F09 Invite a teammate
    S30 -> Invite -> email + role -> teammate gets email -> signs up -> joins workspace
    edge: seat limit, already a member

F10 Upgrade plan
    S33 or S32 -> choose plan + period -> checkout -> limits lift
    edge: payment fails, downgrade above new limits, pause, cancel (keeps until cycle end)

F11 Unified chat during a stream
    live stream -> S20 comments from YouTube/Facebook/Twitch/LinkedIn/Kick -> reply or show on screen

F12 24/7 YouTube stream (add-on)
    S04 24-hour Stream -> playlist/loop -> YouTube -> runs up to 30 days per broadcast
```

## Components

| component | variants | states | used on |
| --- | --- | --- | --- |
| Button | primary, secondary, ghost, danger, icon | default, hover, focus, disabled, loading | all |
| App shell | sidebar, top bar | collapsed, expanded, mobile drawer, light, dark | S02-S35 |
| Source card | studio, encoder, pre-recorded | default, locked | S02, S04 |
| Wizard stepper | 4 steps | current, done, invalid | S10-S13 |
| Destination toggle row | platform icon + account name | on, off, disabled (limit), expired | S11, S14, S17 |
| Plan limit counter | "3 of 5" | ok, at limit | S11, S17, S19, S26, S30 |
| File uploader | device, cloud picker | idle, uploading %, error | S10, S18, S26 |
| Copy field | secret (masked), plain | copied toast | S14, S25, S28 |
| Date/time picker + timezone | | invalid | S13, S16 |
| Repeat editor | every N, days/weeks, occurrences | | S13 |
| Modal | form, confirm, upsell | | S06, S07, S30, S33 |
| Toast | success, error, info | | all |
| Status badge | scheduled, live, ended, failed, recording | | S08, S09, S16 |
| Table/list row | stream, media, member, player | hover, selected | S08, S26, S27, S30 |
| Video tile | camera, screen, media | speaking, muted, off, on-stage, backstage | S16 |
| Layout picker | 5 layouts, 3 frame shapes, landscape/portrait | selected | S16 |
| Chat message | platform badge, private | highlighted on screen | S20, S35 |
| Color/font/preset picker | | | S18 |
| Banner / ticker item | folder, item | showing, hidden | S18, S16 |
| Plan card | 5 plans | current, recommended | S32 |
| Empty state | per list | | S05, S08, S26, S27, S30 |

## Inferred data model

```
User         id, email, name, avatar, password_hash | oauth, theme, created_at
             evidence: S01, S31   confidence: high
Workspace    id, owner_id, plan, billing_period, status (active|paused|past_due), addons
             evidence: team seats per plan, pause/cancel FAQ   confidence: medium (could live on User)
Membership   workspace_id, user_id, role (owner|admin|cohost|host), invited_email, status
             evidence: S30, studio roles   confidence: medium
Destination  id, workspace_id, platform (youtube|facebook|twitch|linkedin|x|kick|tiktok|instagram|custom_rtmp|...),
             account_name, oauth_tokens (encrypted), rtmp_url, stream_key (encrypted), status
             evidence: S05-S07   confidence: high
MediaItem    id, workspace_id, kind (upload|recording|cloud_import|image|audio|logo|background),
             filename, size, duration, format, storage_url, source (device|gdrive|dropbox|onedrive|zoom)
             evidence: S10, S26, S18   confidence: high
Stream       id, workspace_id, source (studio|encoder|prerecorded|24x7), title, description, thumbnail_id,
             status (draft|scheduled|live|ended|failed|cancelled), scheduled_at, timezone, started_at, ended_at,
             quality (720p|1080p), loop, captions_srt_id, auto_record, recording_id,
             options json (orientation, delete_vod, dvr, kids, monetization)
             evidence: S08-S17   confidence: high (fields marked verify are guesses)
StreamDestination  stream_id, destination_id | player_id | website_id, per_dest_title (guess),
             platform_broadcast_id, status, error
             evidence: per-platform status needed for relay   confidence: medium
Recurrence   stream_id, every_n, unit (days|weeks), occurrences
             evidence: S13   confidence: high
PlaylistItem stream_id, media_id, position
             evidence: playlist feature (Pro)   confidence: medium
StreamKey    id, workspace_id, server_url, key, protocol, is_backup, last_seen_at
             evidence: S14   confidence: high
StudioRoom   id, workspace_id, slug (instant) | null, is_instant, active_setup_id, auth_required
StudioSetup  id, workspace_id, name, color, font, preset, show_names, logo_ids, background_id, music_id, overlay_ids
Banner       id, setup_id, folder, kind (banner|ticker), text
Scene        id, room_id, layout, frame_shape, orientation, intro_media_id, outro_media_id
             evidence: S16, S18   confidence: medium
Participant  room_id, user_id | null, display_name, role (host|cohost|guest), on_stage
ChatMessage  stream_id, platform, author, text, is_private, created_at
             evidence: S20   confidence: medium
Player       id, workspace_id, name, controls json, background_id, style (dark|light), chat_enabled,
             chat_position, password_hash, allowed_domains, embed_token
             evidence: S28   confidence: high
Website      id, workspace_id, subdomain, custom_domain, title, branding json, password_hash
             evidence: S29   confidence: guess (articles not read)
Product      id, workspace_id, name, price, url, image_id (Live Sales)   confidence: guess
Plan         code, price_m, price_y, max_destinations, max_quality, seats, storage_gb, bandwidth_tb,
             prerec_max_minutes, live_max_minutes, stream_keys, studio_guests, scheduled_cap, flags
             evidence: pricing tables   confidence: high
```

Relationships: Workspace 1-n Membership n-1 User; Workspace 1-n Destination, MediaItem,
Stream, StreamKey, Player, Website, StudioRoom; Stream 1-n StreamDestination; Stream 0-1
Recurrence; Stream 1-n PlaylistItem; StudioRoom 1-n Scene, Participant; StudioSetup 1-n Banner.

### Plan limits (seed data)

| plan | $/mo | dest | quality | seats | storage | bandwidth | pre-rec max | encoder session | keys | studio guests | scheduled |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Free | 0 | 2 | 720p | 1 | 1 GB | - | 15 min | 1 h (RTMP only) | 1 | 4 | 3 |
| Basic | 15 | 5 | 720p | 1 | 5 GB | 0.5 TB | 1 h | 2 h | 1 | 6 | unlimited |
| Standard | 39 | 10 | 1080p | 4 | 20 GB | 1.5 TB | 3 h | 6 h | 2 | 10 | unlimited |
| Professional | 49 | 30 | 1080p | 6 | 50 GB | 2.5 TB | 8 h | 10 h | 5 | 12 | unlimited |
| Enterprise | 99 | 50 | 1080p | 10 | 150 GB | 5 TB | 20 h | 20 h | 10 | 16 | unlimited |

Gates: loop Basic+; captions and repeat Standard+; playlists, teleprompter, RTMP source in
studio, custom invite links, Live Sales Pro+; backup key and 24/7 included on Enterprise.
Add-ons: +5 destinations $10, 24/7 $30, +2 seats $10, +1 TB $10, +10 GB $10. Scheduling up to 60 days ahead.
Use these as defaults for your own pricing; set your own numbers.

## Feature matrix

See `features.csv`. Must: 32, should: 26, could: 17, skip: 6 (81 rows).

## Out of scope (cannot or should not be cloned)

- OneStream's name, logo, marketing copy, illustrations, built-in visuals and music library.
- Their platform partner approvals: each destination's API access (YouTube Live API quota,
  Facebook/Instagram Live, LinkedIn Live, TikTok Live, X) must be applied for under your own
  developer accounts. Instagram and TikTok live APIs are restricted; expect custom RTMP only at first.
- Their user base and their 50,000+ creators.
- The native iOS/Android apps (separate project).
- Their streaming infrastructure; you rent or run your own (see hard parts).

## Size

Screens 35, flows 12, entities 20. Hard parts:
1. **Media pipeline**: RTMP/RTMPS/SRT/WHIP ingest, transcoding to 720p/1080p, fan-out relay to N
   destinations, pre-recorded files pushed as live on a schedule (ffmpeg workers + job scheduler),
   24/7 loops, server-side recording, bandwidth metering. Buy (Mux, Cloudflare Stream, AWS IVS/MediaLive,
   or self-hosted nginx-rtmp/SRS/MediaMTX + ffmpeg).
2. **Browser studio**: WebRTC multi-party room (LiveKit or similar), server-side compositing of
   layouts, overlays, banners and tickers into one program feed (e.g. LiveKit Egress with a web template).
3. **Platform integrations**: OAuth and live-broadcast APIs per platform (create broadcast, set title,
   privacy, DVR, monetization), token refresh, and polling/reading chat from each for unified chat.

Also: storage and cloud imports (Drive, Dropbox, OneDrive, Zoom), plan enforcement everywhere, Stripe billing.

Size: **XL** for everything at once. Rescope to an **L** first release: encoder + pre-recorded
scheduling + custom RTMP/YouTube/Facebook/Twitch destinations + library + plans. Add the Studio,
unified chat, players and websites in later releases. No promise of a perfect clone.

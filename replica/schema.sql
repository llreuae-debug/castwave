-- Schema for the OneStream-style multistreaming clone. Postgres 15+.
-- Access rule: data-layer checks. Every query goes through a helper that is
-- scoped to the caller's workspace_id and role (see architecture.md, "Access").
-- RLS is switched on for every table with no policies, so the public anon key
-- can read nothing; the app server and the media workers use the service role.
--
-- Times: timestamptz, UTC. Money: integer cents + currency. Sizes: bytes (bigint).

create extension if not exists pgcrypto;
create extension if not exists citext;

-- updated_at trigger ------------------------------------------------------
create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ========================================================================
-- Accounts
-- ========================================================================

-- One row per auth user. On Supabase, id = auth.users.id (insert by trigger).
create table users (
  id uuid primary key default gen_random_uuid(),
  email citext not null unique,
  name text,
  avatar_url text,
  theme text not null default 'system' check (theme in ('system','light','dark')),
  default_workspace_id uuid,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Plans are seed data; limits drive every gate in the app and the workers.
create table plans (
  code text primary key check (code in ('free','basic','standard','professional','enterprise')),
  name text not null,
  price_month_cents int not null,
  price_year_cents int not null,
  currency text not null default 'usd',
  max_destinations int not null,
  max_height int not null check (max_height in (720,1080)),
  seats int not null,
  storage_bytes bigint not null,
  bandwidth_bytes_month bigint not null,
  prerecorded_max_seconds int not null,
  live_session_max_seconds int not null,
  stream_keys int not null,
  studio_guests int not null,
  scheduled_cap int,                       -- null = unlimited
  schedule_ahead_days int not null default 60,
  allowed_ingest text[] not null,          -- {'rtmp'} or {'rtmp','rtmps','srt','whip'}
  features text[] not null default '{}',   -- loop, captions, repeat, playlist, teleprompter, live_sales, backup_key, players, websites, remove_watermark
  stripe_price_month text,
  stripe_price_year text,
  sort int not null
);

create table workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid not null references users(id) on delete restrict, -- transfer or delete workspace first
  plan_code text not null default 'free' references plans(code) on delete restrict,
  billing_period text check (billing_period in ('month','year')),
  subscription_status text not null default 'none'
    check (subscription_status in ('none','active','trialing','past_due','paused','canceled')),
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  storage_used_bytes bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on workspaces (owner_id);
alter table users add constraint users_default_ws_fk
  foreign key (default_workspace_id) references workspaces(id) on delete set null;

create table memberships (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role text not null check (role in ('owner','admin','cohost')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);
create index on memberships (user_id);
create unique index one_owner_per_workspace on memberships (workspace_id) where role = 'owner';

create table invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  email citext not null,
  role text not null check (role in ('admin','cohost')),
  token_hash text not null unique,
  invited_by uuid references users(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','accepted','revoked','expired')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index one_pending_invite on invitations (workspace_id, email) where status = 'pending';

-- Purchased add-ons, mirrored from Stripe subscription items.
create table workspace_addons (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  kind text not null check (kind in ('destinations_5','seats_2','storage_10gb','bandwidth_1tb','stream_24x7')),
  quantity int not null check (quantity > 0),
  stripe_subscription_item_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, kind)
);

-- Monthly usage counters (bandwidth = bytes sent to all destinations).
create table usage_periods (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  period_start date not null,
  egress_bytes bigint not null default 0,
  stream_seconds bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, period_start)
);

-- Stripe webhook idempotency.
create table stripe_events (
  id text primary key,                      -- evt_...
  type text not null,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

-- ========================================================================
-- Destinations and cloud connections
-- ========================================================================

create table destinations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  platform text not null check (platform in
    ('youtube','facebook','twitch','linkedin','x','kick','tiktok','instagram','custom_rtmp')),
  target_kind text not null default 'account'
    check (target_kind in ('account','page','group','channel','rtmp')),
  external_id text,                          -- channel/page id on the platform
  display_name text not null,
  avatar_url text,
  -- secrets: encrypted with the app's KMS key before insert, never returned to the browser
  access_token_enc bytea,
  refresh_token_enc bytea,
  token_expires_at timestamptz,
  rtmp_url text,
  stream_key_enc bytea,
  status text not null default 'connected' check (status in ('connected','expired','error','disconnected')),
  last_error text,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rtmp_needs_url check (platform <> 'custom_rtmp' or (rtmp_url is not null and stream_key_enc is not null))
);
create index on destinations (workspace_id, status);
create unique index one_link_per_account on destinations (workspace_id, platform, external_id) where external_id is not null;

create table cloud_connections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  provider text not null check (provider in ('google_drive','dropbox','onedrive','zoom')),
  account_email text,
  access_token_enc bytea not null,
  refresh_token_enc bytea,
  token_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, user_id, provider)
);

-- ========================================================================
-- Media library
-- ========================================================================

create table media_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  kind text not null check (kind in ('video','recording','image','audio','logo','background','captions')),
  source text not null check (source in ('upload','google_drive','dropbox','onedrive','zoom','studio','stream')),
  filename text not null,
  mime_type text not null,
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  duration_seconds numeric(10,3),
  width int,
  height int,
  storage_key text unique,                   -- R2 object key
  status text not null default 'pending'
    check (status in ('pending','uploading','importing','processing','ready','failed')),
  error text,
  uploaded_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on media_items (workspace_id, kind, created_at desc);
create index on media_items (status) where status in ('uploading','importing','processing');

-- ========================================================================
-- Streams
-- ========================================================================

create table stream_keys (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null default 'Primary',
  key text not null unique,                  -- random 32+ chars; the MediaMTX path is ingest/<key>
  is_backup boolean not null default false,
  primary_key_id uuid references stream_keys(id) on delete cascade,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint backup_points_to_primary check (is_backup = (primary_key_id is not null))
);
create index on stream_keys (workspace_id);

create table stream_players (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  options jsonb not null default '{"controls":["play","volume","progress","fullscreen"],"style":"dark"}',
  background_media_id uuid references media_items(id) on delete set null,
  chat_enabled boolean not null default false,
  chat_position text not null default 'right' check (chat_position in ('left','right','bottom')),
  password_hash text,
  allowed_domains text[] not null default '{}',
  embed_token text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on stream_players (workspace_id);

create table websites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  subdomain citext not null unique check (subdomain ~ '^[a-z0-9-]{3,40}$'),
  custom_domain citext unique,
  domain_verified_at timestamptz,
  title text not null,
  branding jsonb not null default '{}',
  password_hash text,
  player_id uuid references stream_players(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on websites (workspace_id);

create table studio_setups (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null default 'Default',
  brand_color text not null default '#4f46e5' check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  font text not null default 'Inter',
  style_preset text not null default 'classic'
    check (style_preset in ('bubble','retro','minimal','glow','classic','futuristic')),
  show_names boolean not null default true,
  logo_media_id uuid references media_items(id) on delete set null,
  logo2_media_id uuid references media_items(id) on delete set null,
  background_media_id uuid references media_items(id) on delete set null,
  music_media_id uuid references media_items(id) on delete set null,
  overlay_media_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on studio_setups (workspace_id);

create table banners (
  id uuid primary key default gen_random_uuid(),
  setup_id uuid not null references studio_setups(id) on delete cascade,
  kind text not null check (kind in ('banner','ticker')),
  folder text not null default 'General',
  text text not null check (length(text) <= 500),
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on banners (setup_id, kind, position);

create table studio_rooms (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  is_instant boolean not null default false,
  slug citext unique check (slug ~ '^[a-z0-9-]{3,40}$'),  -- instant studio link
  invite_token text not null unique,                     -- guest link
  setup_id uuid references studio_setups(id) on delete set null,
  livekit_room text not null unique,
  require_guest_auth boolean not null default false,
  layout text not null default 'grid' check (layout in ('solo','grid','sidebar','spotlight','pip')),
  frame_shape text not null default 'rect' check (frame_shape in ('rect','rounded','circle')),
  orientation text not null default 'landscape' check (orientation in ('landscape','portrait')),
  stage jsonb not null default '{}',        -- who is on stage, active banner, shared media
  script text,                              -- teleprompter
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on studio_rooms (workspace_id);
create unique index one_instant_room on studio_rooms (workspace_id) where is_instant;

create table streams (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  created_by uuid references users(id) on delete set null,
  source text not null check (source in ('studio','encoder','prerecorded','loop_24x7')),
  title text not null check (length(title) between 1 and 100),
  description text check (length(description) <= 5000),
  thumbnail_media_id uuid references media_items(id) on delete set null,
  status text not null default 'draft'
    check (status in ('draft','scheduled','starting','live','ending','ended','failed','cancelled')),
  scheduled_at timestamptz,
  timezone text not null default 'UTC',     -- IANA name the user picked; for display and recurrence only
  started_at timestamptz,
  ended_at timestamptz,
  max_end_at timestamptz,                   -- started_at + plan session cap; the worker cuts it there
  quality int not null default 720 check (quality in (720,1080)),
  loop boolean not null default false,
  captions_media_id uuid references media_items(id) on delete set null,
  auto_record boolean not null default false,
  recording_media_id uuid references media_items(id) on delete set null,
  stream_key_id uuid references stream_keys(id) on delete set null,
  studio_room_id uuid references studio_rooms(id) on delete set null,
  options jsonb not null default '{}',      -- orientation_360, delete_vod_after, dvr, made_for_kids, monetization
  series_id uuid,                           -- recurring occurrences share this
  occurrence int,
  failure_reason text,
  ingest_path text unique,                  -- MediaMTX path the relay reads from
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint source_fields check (
    (source <> 'encoder' or stream_key_id is not null) and
    (source <> 'studio' or studio_room_id is not null)),
  constraint schedule_needed check (status <> 'scheduled' or scheduled_at is not null),
  constraint ended_after_start check (ended_at is null or started_at is null or ended_at >= started_at)
);
create index on streams (workspace_id, status, scheduled_at);
create index on streams (workspace_id, created_at desc);
create index due_streams on streams (scheduled_at) where status = 'scheduled';
create index on streams (series_id) where series_id is not null;
create index on streams (stream_key_id);
create index on streams (studio_room_id);
-- One live/starting stream per stream key at a time.
create unique index one_live_per_key on streams (stream_key_id)
  where status in ('starting','live','ending') and stream_key_id is not null;

create table stream_recurrences (
  id uuid primary key default gen_random_uuid(),
  series_id uuid not null unique,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  every_n int not null check (every_n between 1 and 365),
  unit text not null check (unit in ('day','week')),
  occurrences int not null check (occurrences between 2 and 100),
  first_at timestamptz not null,
  timezone text not null,                   -- next = first_at + n*unit in THIS zone (keeps wall-clock time over DST)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table playlist_items (
  id uuid primary key default gen_random_uuid(),
  stream_id uuid not null references streams(id) on delete cascade,
  media_id uuid not null references media_items(id) on delete restrict, -- can't delete a video a scheduled stream uses
  position int not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (stream_id, position)
);
create index on playlist_items (media_id);

-- One row per output of a stream: a platform account, a player or a website.
create table stream_destinations (
  id uuid primary key default gen_random_uuid(),
  stream_id uuid not null references streams(id) on delete cascade,
  destination_id uuid references destinations(id) on delete set null,
  player_id uuid references stream_players(id) on delete set null,
  website_id uuid references websites(id) on delete set null,
  title_override text,
  privacy text check (privacy in ('public','unlisted','private')),
  platform_broadcast_id text,               -- e.g. YouTube liveBroadcast id
  platform_stream_url text,                 -- resolved RTMP ingest + key at go-live (encrypted copy kept in worker memory only)
  watch_url text,
  status text not null default 'pending'
    check (status in ('pending','preparing','ready','live','ended','failed','skipped')),
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exactly_one_target check (num_nonnulls(destination_id, player_id, website_id) <= 1)
);
create index on stream_destinations (stream_id);
create index on stream_destinations (destination_id);
create index on stream_destinations (player_id);
create index on stream_destinations (website_id);
create unique index one_row_per_dest on stream_destinations (stream_id, destination_id) where destination_id is not null;

-- Each time media actually flowed: for metering, history and debugging.
create table stream_sessions (
  id uuid primary key default gen_random_uuid(),
  stream_id uuid not null references streams(id) on delete cascade,
  worker_id text not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  ingest_bytes bigint not null default 0,
  egress_bytes bigint not null default 0,
  end_reason text check (end_reason in ('user','source_ended','plan_limit','error','bandwidth_limit')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on stream_sessions (stream_id);
create unique index one_open_session on stream_sessions (stream_id) where ended_at is null;

-- Unified chat (stored for replay and moderation; pruned after 30 days).
create table chat_messages (
  id uuid primary key default gen_random_uuid(),
  stream_id uuid not null references streams(id) on delete cascade,
  platform text not null,
  external_id text,
  author_name text not null,
  author_avatar text,
  body text not null,
  is_private boolean not null default false,  -- studio backchannel
  sender_user_id uuid references users(id) on delete set null,
  shown_on_screen_at timestamptz,
  sent_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on chat_messages (stream_id, sent_at);
create unique index chat_dedupe on chat_messages (stream_id, platform, external_id) where external_id is not null;

create table products (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  price_cents int check (price_cents >= 0),
  currency text not null default 'usd',
  url text not null,
  image_media_id uuid references media_items(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on products (workspace_id);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid references users(id) on delete cascade,   -- null = everyone in the workspace
  kind text not null,                                       -- stream_started, stream_failed, destination_expired, invite_accepted, limit_near
  data jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on notifications (workspace_id, user_id, created_at desc);

-- ========================================================================
-- Triggers and RLS
-- ========================================================================
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename not in ('plans','stripe_events') loop
    execute format('create trigger %I_updated before update on %I for each row execute function set_updated_at()', t, t);
  end loop;
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- ========================================================================
-- Seed: plans (defaults from recon; set your own prices before launch)
-- ========================================================================
insert into plans (code,name,price_month_cents,price_year_cents,max_destinations,max_height,seats,storage_bytes,
  bandwidth_bytes_month,prerecorded_max_seconds,live_session_max_seconds,stream_keys,studio_guests,scheduled_cap,
  allowed_ingest,features,sort) values
('free','Free',0,0,2,720,1,1e9,0.1e12,900,3600,1,4,3,'{rtmp}','{}',0),
('basic','Basic',1500,14400,5,720,1,5e9,0.5e12,3600,7200,1,6,null,'{rtmp,rtmps,srt,whip}',
  '{loop,players,websites,remove_watermark,studio_media}',1),
('standard','Standard',3900,37400,10,1080,4,20e9,1.5e12,10800,21600,2,10,null,'{rtmp,rtmps,srt,whip}',
  '{loop,captions,repeat,players,websites,remove_watermark,studio_media}',2),
('professional','Professional',4900,47000,30,1080,6,50e9,2.5e12,28800,36000,5,12,null,'{rtmp,rtmps,srt,whip}',
  '{loop,captions,repeat,playlist,teleprompter,live_sales,studio_rtmp_source,custom_invite,players,websites,remove_watermark,studio_media}',3),
('enterprise','Enterprise',9900,95000,50,1080,10,150e9,5e12,72000,72000,10,16,null,'{rtmp,rtmps,srt,whip}',
  '{loop,captions,repeat,playlist,teleprompter,live_sales,studio_rtmp_source,custom_invite,players,websites,remove_watermark,studio_media,backup_key,stream_24x7}',4);
-- Free bandwidth (100 GB) and every yearly price except Basic ($144) are guesses: recon did not see them.

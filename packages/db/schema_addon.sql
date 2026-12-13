-- Add-on schema: video hosting, watch pages, monetization, polls, clips, analytics.
-- Run after schema.sql. Same rules: data-layer checks, RLS on with no policies,
-- timestamptz in UTC, money in integer cents + currency.

-- Hosted videos are media_items published for viewers.
create table hosted_videos (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  media_id uuid references media_items(id) on delete set null,
  stream_id uuid references streams(id) on delete set null,   -- replay of a live stream
  title text not null check (length(title) between 1 and 200),
  description text,
  thumbnail_media_id uuid references media_items(id) on delete set null,
  hls_key text,                                                -- R2 prefix of the HLS renditions
  visibility text not null default 'private' check (visibility in ('public','unlisted','private')),
  publish_at timestamptz,
  password_hash text,
  email_gate boolean not null default false,
  cta jsonb not null default '[]',              -- [{label,url,show_at_seconds}]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on hosted_videos (workspace_id, created_at desc);
create index on hosted_videos (publish_at) where publish_at is not null;

-- Playlists, galleries, grids and catalogs share one table.
create table collections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  layout text not null default 'playlist' check (layout in ('playlist','gallery','grid','catalog')),
  embed_token text not null unique,
  theme jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on collections (workspace_id);

create table collection_items (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references collections(id) on delete cascade,
  video_id uuid not null references hosted_videos(id) on delete cascade,
  position int not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (collection_id, position),
  unique (collection_id, video_id)
);
create index on collection_items (video_id);

-- Branded watch page per workspace (private URL streaming + offline display).
create table watch_pages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  slug citext not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  title text not null,
  player_id uuid references stream_players(id) on delete set null,
  offline_mode text not null default 'countdown' check (offline_mode in ('countdown','video','collection','image')),
  offline_video_id uuid references hosted_videos(id) on delete set null,
  offline_collection_id uuid references collections(id) on delete set null,
  branding jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on watch_pages (workspace_id);

-- End viewers (people who watch / buy). Separate from users (creators).
create table viewers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  email citext not null,
  name text,
  marketing_opt_in boolean not null default false,
  stripe_customer_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, email)
);

-- Creator's Stripe Connect account (payouts go to them).
create table payout_accounts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique references workspaces(id) on delete cascade,
  stripe_account_id text not null unique,
  charges_enabled boolean not null default false,
  payouts_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- What a viewer can buy: a ticket to a live stream, pay-per-view on a video or
-- collection, or a subscription to everything in the workspace.
create table offers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  kind text not null check (kind in ('ticket','ppv','subscription')),
  name text not null,
  price_cents int not null check (price_cents >= 50),
  currency text not null default 'usd',
  interval text check (interval in ('month','year')),
  stream_id uuid references streams(id) on delete cascade,
  video_id uuid references hosted_videos(id) on delete cascade,
  collection_id uuid references collections(id) on delete cascade,
  rental_hours int check (rental_hours > 0),     -- null = buy forever
  active boolean not null default true,
  stripe_price_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint interval_only_for_subs check ((kind = 'subscription') = (interval is not null)),
  constraint ticket_has_stream check (kind <> 'ticket' or stream_id is not null),
  constraint ppv_has_target check (kind <> 'ppv' or num_nonnulls(video_id, collection_id) = 1)
);
create index on offers (workspace_id, active);
create index on offers (stream_id);
create index on offers (video_id);
create index on offers (collection_id);

create table purchases (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  viewer_id uuid not null references viewers(id) on delete cascade,
  offer_id uuid not null references offers(id) on delete restrict,
  status text not null default 'pending'
    check (status in ('pending','paid','active','past_due','canceled','refunded','expired')),
  amount_cents int not null,
  platform_fee_cents int not null default 0,
  currency text not null default 'usd',
  stripe_checkout_id text unique,
  stripe_subscription_id text unique,
  access_until timestamptz,                     -- rentals and subscription period end
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on purchases (viewer_id, status);
create index on purchases (offer_id);
create index on purchases (workspace_id, created_at desc);

create table donations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  stream_id uuid references streams(id) on delete set null,
  viewer_id uuid references viewers(id) on delete set null,
  amount_cents int not null check (amount_cents >= 100),
  currency text not null default 'usd',
  message text check (length(message) <= 300),
  stripe_payment_intent_id text unique,
  status text not null default 'pending' check (status in ('pending','succeeded','failed','refunded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on donations (workspace_id, created_at desc);
create index on donations (stream_id);

-- External donation links shown as on-screen calls to action (PayPal, Patreon...).
create table donation_links (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  provider text not null check (provider in ('paypal','venmo','cashapp','patreon','tithely','givelify','other')),
  label text not null,
  url text not null check (url ~ '^https://'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on donation_links (workspace_id);

-- Live polls (studio and watch page).
create table polls (
  id uuid primary key default gen_random_uuid(),
  stream_id uuid not null references streams(id) on delete cascade,
  question text not null check (length(question) <= 200),
  options text[] not null check (array_length(options,1) between 2 and 6),
  status text not null default 'draft' check (status in ('draft','open','closed')),
  show_on_screen boolean not null default false,
  opened_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on polls (stream_id);

create table poll_votes (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references polls(id) on delete cascade,
  voter_key text not null,                       -- viewer id, or hashed anon session
  option_index int not null check (option_index between 0 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (poll_id, voter_key)
);

-- Short social clips cut from recordings or hosted videos.
create table clips (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  source_media_id uuid not null references media_items(id) on delete cascade,
  output_media_id uuid references media_items(id) on delete set null,
  start_seconds numeric(10,3) not null check (start_seconds >= 0),
  end_seconds numeric(10,3) not null,
  aspect text not null default '9:16' check (aspect in ('9:16','1:1','16:9')),
  captions boolean not null default false,
  status text not null default 'queued' check (status in ('queued','rendering','ready','failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clip_length check (end_seconds > start_seconds and end_seconds - start_seconds <= 180)
);
create index on clips (workspace_id, created_at desc);

-- Viewer analytics: raw heartbeats, rolled up daily.
create table view_events (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  video_id uuid references hosted_videos(id) on delete cascade,
  stream_id uuid references streams(id) on delete cascade,
  session_key text not null,                     -- random per playback, no personal data
  seconds_watched int not null default 0,
  country text,
  device text,
  referrer_host text,
  created_at timestamptz not null default now()
);
create index on view_events (workspace_id, created_at);

create table view_daily (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  day date not null,
  video_id uuid references hosted_videos(id) on delete cascade,
  stream_id uuid references streams(id) on delete cascade,
  views int not null default 0,
  unique_viewers int not null default 0,
  watch_seconds bigint not null default 0
);
create unique index view_daily_key on view_daily
  (workspace_id, day, coalesce(video_id,'00000000-0000-0000-0000-000000000000'), coalesce(stream_id,'00000000-0000-0000-0000-000000000000'));

-- Shopify store link for shoppable streams.
create table shop_connections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique references workspaces(id) on delete cascade,
  shop_domain text not null,
  access_token_enc bytea not null,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table products add column shopify_product_id text;
alter table products add column shopify_variant_id text;
create unique index products_shopify on products (workspace_id, shopify_product_id) where shopify_product_id is not null;

-- Camera sources that join the studio from another device (phone via QR, SRT/RTMP feed).
create table studio_sources (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references studio_rooms(id) on delete cascade,
  kind text not null check (kind in ('phone_camera','rtmp','srt','whip','screen')),
  label text not null,
  join_token text unique,
  owner_user_id uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on studio_sources (room_id);

-- Event pass (one-off plan for a single event).
create table event_passes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  stripe_payment_intent_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pass_window check (ends_at > starts_at)
);
create index on event_passes (workspace_id, ends_at);

alter table workspaces add column trial_ends_at timestamptz;

do $$
declare t text;
begin
  foreach t in array array['hosted_videos','collections','collection_items','watch_pages','viewers','payout_accounts',
    'offers','purchases','donations','donation_links','polls','poll_votes','clips','shop_connections','studio_sources','event_passes'] loop
    execute format('create trigger %I_updated before update on %I for each row execute function set_updated_at()', t, t);
  end loop;
  foreach t in array array['hosted_videos','collections','collection_items','watch_pages','viewers','payout_accounts',
    'offers','purchases','donations','donation_links','polls','poll_votes','clips','view_events','view_daily',
    'shop_connections','studio_sources','event_passes'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- New plan feature flags (add to plans.features):
-- hosting, watch_pages, collections, polls, clips, analytics, donations,
-- tickets, ppv, subscriptions, email_gate, video_password, shopify, chroma_key, phone_camera

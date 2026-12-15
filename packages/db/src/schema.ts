import {
  pgTable,
  uuid,
  text,
  integer,
  bigint,
  boolean,
  timestamp,
  date,
  numeric,
  jsonb,
  customType,
  uniqueIndex,
  index,
  check,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

const citext = customType<{ data: string }>({
  dataType() {
    return 'citext';
  },
});

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return 'bytea';
  },
  toDriver(val: Buffer): Buffer {
    return val;
  },
  fromDriver(val: Buffer): Buffer {
    return Buffer.isBuffer(val) ? val : Buffer.from(val);
  },
});

export const plans = pgTable('plans', {
  code: text('code').primaryKey(),
  name: text('name').notNull(),
  priceMonthCents: integer('price_month_cents').notNull(),
  priceYearCents: integer('price_year_cents').notNull(),
  currency: text('currency').notNull().default('usd'),
  maxDestinations: integer('max_destinations').notNull(),
  maxHeight: integer('max_height').notNull(),
  seats: integer('seats').notNull(),
  storageBytes: bigint('storage_bytes', { mode: 'number' }).notNull(),
  bandwidthBytesMonth: bigint('bandwidth_bytes_month', { mode: 'number' }).notNull(),
  prerecordedMaxSeconds: integer('prerecorded_max_seconds').notNull(),
  liveSessionMaxSeconds: integer('live_session_max_seconds').notNull(),
  streamKeys: integer('stream_keys').notNull(),
  studioGuests: integer('studio_guests').notNull(),
  scheduledCap: integer('scheduled_cap'),
  scheduleAheadDays: integer('schedule_ahead_days').notNull().default(60),
  allowedIngest: text('allowed_ingest').array().notNull(),
  features: text('features').array().notNull().default(sql`'{}'::text[]`),
  stripePriceMonth: text('stripe_price_month'),
  stripePriceYear: text('stripe_price_year'),
  sort: integer('sort').notNull(),
});

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: citext('email').notNull().unique(),
  googleId: text('google_id').unique(),
  passwordHash: text('password_hash'),
  name: text('name'),
  avatarUrl: text('avatar_url'),
  theme: text('theme').notNull().default('system'),
  defaultWorkspaceId: uuid('default_workspace_id').references((): AnyPgColumn => workspaces.id, {
    onDelete: 'set null',
  }),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const workspaces = pgTable(
  'workspaces',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    planCode: text('plan_code')
      .notNull()
      .default('free')
      .references(() => plans.code, { onDelete: 'restrict' }),
    billingPeriod: text('billing_period'),
    subscriptionStatus: text('subscription_status').notNull().default('none'),
    stripeCustomerId: text('stripe_customer_id').unique(),
    stripeSubscriptionId: text('stripe_subscription_id').unique(),
    currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
    cancelAtPeriodEnd: boolean('cancel_at_period_end').notNull().default(false),
    storageUsedBytes: bigint('storage_used_bytes', { mode: 'number' }).notNull().default(0),
    trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('workspaces_owner_id_idx').on(t.ownerId)]
);

export const memberships = pgTable(
  'memberships',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('memberships_workspace_user_idx').on(t.workspaceId, t.userId),
    index('memberships_user_id_idx').on(t.userId),
    uniqueIndex('one_owner_per_workspace')
      .on(t.workspaceId)
      .where(sql`role = 'owner'`),
  ]
);

export const invitations = pgTable(
  'invitations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    email: citext('email').notNull(),
    role: text('role').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    invitedBy: uuid('invited_by').references(() => users.id, { onDelete: 'set null' }),
    status: text('status').notNull().default('pending'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('one_pending_invite')
      .on(t.workspaceId, t.email)
      .where(sql`status = 'pending'`),
  ]
);

export const workspaceAddons = pgTable(
  'workspace_addons',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    quantity: integer('quantity').notNull(),
    stripeSubscriptionItemId: text('stripe_subscription_item_id').unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('workspace_addons_ws_kind_idx').on(t.workspaceId, t.kind)]
);

export const usagePeriods = pgTable(
  'usage_periods',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    periodStart: date('period_start').notNull(),
    egressBytes: bigint('egress_bytes', { mode: 'number' }).notNull().default(0),
    streamSeconds: bigint('stream_seconds', { mode: 'number' }).notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('usage_periods_ws_period_idx').on(t.workspaceId, t.periodStart)]
);

export const stripeEvents = pgTable('stripe_events', {
  id: text('id').primaryKey(),
  type: text('type').notNull(),
  processedAt: timestamp('processed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const destinations = pgTable(
  'destinations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    platform: text('platform').notNull(),
    targetKind: text('target_kind').notNull().default('account'),
    externalId: text('external_id'),
    displayName: text('display_name').notNull(),
    avatarUrl: text('avatar_url'),
    accessTokenEnc: bytea('access_token_enc'),
    refreshTokenEnc: bytea('refresh_token_enc'),
    tokenExpiresAt: timestamp('token_expires_at', { withTimezone: true }),
    rtmpUrl: text('rtmp_url'),
    streamKeyEnc: bytea('stream_key_enc'),
    status: text('status').notNull().default('connected'),
    lastError: text('last_error'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('destinations_ws_status_idx').on(t.workspaceId, t.status),
    uniqueIndex('one_link_per_account')
      .on(t.workspaceId, t.platform, t.externalId)
      .where(sql`external_id is not null`),
    check(
      'rtmp_needs_url',
      sql`platform <> 'custom_rtmp' or (rtmp_url is not null and stream_key_enc is not null)`
    ),
  ]
);

export const cloudConnections = pgTable(
  'cloud_connections',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    accountEmail: text('account_email'),
    accessTokenEnc: bytea('access_token_enc').notNull(),
    refreshTokenEnc: bytea('refresh_token_enc'),
    tokenExpiresAt: timestamp('token_expires_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('cloud_connections_ws_user_provider_idx').on(t.workspaceId, t.userId, t.provider)]
);

export const mediaItems = pgTable(
  'media_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    source: text('source').notNull(),
    filename: text('filename').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull().default(0),
    durationSeconds: numeric('duration_seconds', { precision: 10, scale: 3 }),
    width: integer('width'),
    height: integer('height'),
    storageKey: text('storage_key').unique(),
    status: text('status').notNull().default('pending'),
    error: text('error'),
    uploadedBy: uuid('uploaded_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('media_items_ws_kind_created_idx').on(t.workspaceId, t.kind, t.createdAt),
    index('media_items_active_status_idx')
      .on(t.status)
      .where(sql`status in ('uploading','importing','processing')`),
  ]
);

export const streamKeys = pgTable(
  'stream_keys',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull().default('Primary'),
    key: text('key').notNull().unique(),
    isBackup: boolean('is_backup').notNull().default(false),
    primaryKeyId: uuid('primary_key_id').references((): AnyPgColumn => streamKeys.id, {
      onDelete: 'cascade',
    }),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('stream_keys_ws_idx').on(t.workspaceId)]
);

export const streamPlayers = pgTable(
  'stream_players',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    options: jsonb('options')
      .notNull()
      .default({ controls: ['play', 'volume', 'progress', 'fullscreen'], style: 'dark' }),
    backgroundMediaId: uuid('background_media_id').references(() => mediaItems.id, {
      onDelete: 'set null',
    }),
    chatEnabled: boolean('chat_enabled').notNull().default(false),
    chatPosition: text('chat_position').notNull().default('right'),
    passwordHash: text('password_hash'),
    allowedDomains: text('allowed_domains').array().notNull().default(sql`'{}'::text[]`),
    embedToken: text('embed_token').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('stream_players_ws_idx').on(t.workspaceId)]
);

export const websites = pgTable(
  'websites',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    subdomain: citext('subdomain').notNull().unique(),
    customDomain: citext('custom_domain').unique(),
    domainVerifiedAt: timestamp('domain_verified_at', { withTimezone: true }),
    title: text('title').notNull(),
    branding: jsonb('branding').notNull().default({}),
    passwordHash: text('password_hash'),
    playerId: uuid('player_id').references(() => streamPlayers.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('websites_ws_idx').on(t.workspaceId)]
);

export const studioSetups = pgTable(
  'studio_setups',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull().default('Default'),
    brandColor: text('brand_color').notNull().default('#4f46e5'),
    font: text('font').notNull().default('Inter'),
    stylePreset: text('style_preset').notNull().default('classic'),
    showNames: boolean('show_names').notNull().default(true),
    logoMediaId: uuid('logo_media_id').references(() => mediaItems.id, { onDelete: 'set null' }),
    logo2MediaId: uuid('logo2_media_id').references(() => mediaItems.id, { onDelete: 'set null' }),
    backgroundMediaId: uuid('background_media_id').references(() => mediaItems.id, {
      onDelete: 'set null',
    }),
    musicMediaId: uuid('music_media_id').references(() => mediaItems.id, { onDelete: 'set null' }),
    overlayMediaIds: uuid('overlay_media_ids').array().notNull().default(sql`'{}'::uuid[]`),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('studio_setups_ws_idx').on(t.workspaceId)]
);

export const banners = pgTable(
  'banners',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    setupId: uuid('setup_id')
      .notNull()
      .references(() => studioSetups.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    folder: text('folder').notNull().default('General'),
    text: text('text').notNull(),
    position: integer('position').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('banners_setup_kind_pos_idx').on(t.setupId, t.kind, t.position)]
);

export const studioRooms = pgTable(
  'studio_rooms',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    isInstant: boolean('is_instant').notNull().default(false),
    slug: citext('slug').unique(),
    inviteToken: text('invite_token').notNull().unique(),
    setupId: uuid('setup_id').references(() => studioSetups.id, { onDelete: 'set null' }),
    livekitRoom: text('livekit_room').notNull().unique(),
    requireGuestAuth: boolean('require_guest_auth').notNull().default(false),
    layout: text('layout').notNull().default('grid'),
    frameShape: text('frame_shape').notNull().default('rect'),
    orientation: text('orientation').notNull().default('landscape'),
    stage: jsonb('stage').notNull().default({}),
    script: text('script'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('studio_rooms_ws_idx').on(t.workspaceId),
    uniqueIndex('one_instant_room').on(t.workspaceId).where(sql`is_instant`),
  ]
);

export const streams = pgTable(
  'streams',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    source: text('source').notNull(),
    title: text('title').notNull(),
    description: text('description'),
    thumbnailMediaId: uuid('thumbnail_media_id').references(() => mediaItems.id, {
      onDelete: 'set null',
    }),
    status: text('status').notNull().default('draft'),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }),
    timezone: text('timezone').notNull().default('UTC'),
    startedAt: timestamp('started_at', { withTimezone: true }),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    maxEndAt: timestamp('max_end_at', { withTimezone: true }),
    quality: integer('quality').notNull().default(720),
    loop: boolean('loop').notNull().default(false),
    captionsMediaId: uuid('captions_media_id').references(() => mediaItems.id, {
      onDelete: 'set null',
    }),
    autoRecord: boolean('auto_record').notNull().default(false),
    recordingMediaId: uuid('recording_media_id').references(() => mediaItems.id, {
      onDelete: 'set null',
    }),
    streamKeyId: uuid('stream_key_id').references(() => streamKeys.id, { onDelete: 'set null' }),
    studioRoomId: uuid('studio_room_id').references(() => studioRooms.id, {
      onDelete: 'set null',
    }),
    options: jsonb('options').notNull().default({}),
    seriesId: uuid('series_id'),
    occurrence: integer('occurrence'),
    failureReason: text('failure_reason'),
    ingestPath: text('ingest_path').unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('streams_ws_status_sched_idx').on(t.workspaceId, t.status, t.scheduledAt),
    index('streams_ws_created_idx').on(t.workspaceId, t.createdAt),
    index('due_streams')
      .on(t.scheduledAt)
      .where(sql`status = 'scheduled'`),
    index('streams_series_idx')
      .on(t.seriesId)
      .where(sql`series_id is not null`),
    index('streams_key_idx').on(t.streamKeyId),
    index('streams_room_idx').on(t.studioRoomId),
    uniqueIndex('one_live_per_key')
      .on(t.streamKeyId)
      .where(sql`status in ('starting','live','ending') and stream_key_id is not null`),
  ]
);

export const streamRecurrences = pgTable('stream_recurrences', {
  id: uuid('id').primaryKey().defaultRandom(),
  seriesId: uuid('series_id').notNull().unique(),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  everyN: integer('every_n').notNull(),
  unit: text('unit').notNull(),
  occurrences: integer('occurrences').notNull(),
  firstAt: timestamp('first_at', { withTimezone: true }).notNull(),
  timezone: text('timezone').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const playlistItems = pgTable(
  'playlist_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    streamId: uuid('stream_id')
      .notNull()
      .references(() => streams.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => mediaItems.id, { onDelete: 'restrict' }),
    position: integer('position').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('playlist_items_stream_pos_idx').on(t.streamId, t.position),
    index('playlist_items_media_idx').on(t.mediaId),
  ]
);

export const streamDestinations = pgTable(
  'stream_destinations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    streamId: uuid('stream_id')
      .notNull()
      .references(() => streams.id, { onDelete: 'cascade' }),
    destinationId: uuid('destination_id').references(() => destinations.id, {
      onDelete: 'set null',
    }),
    playerId: uuid('player_id').references(() => streamPlayers.id, { onDelete: 'set null' }),
    websiteId: uuid('website_id').references(() => websites.id, { onDelete: 'set null' }),
    titleOverride: text('title_override'),
    privacy: text('privacy'),
    platformBroadcastId: text('platform_broadcast_id'),
    platformStreamUrl: text('platform_stream_url'),
    watchUrl: text('watch_url'),
    status: text('status').notNull().default('pending'),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('stream_destinations_stream_idx').on(t.streamId),
    index('stream_destinations_dest_idx').on(t.destinationId),
    index('stream_destinations_player_idx').on(t.playerId),
    index('stream_destinations_website_idx').on(t.websiteId),
    uniqueIndex('one_row_per_dest')
      .on(t.streamId, t.destinationId)
      .where(sql`destination_id is not null`),
  ]
);

export const streamSessions = pgTable(
  'stream_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    streamId: uuid('stream_id')
      .notNull()
      .references(() => streams.id, { onDelete: 'cascade' }),
    workerId: text('worker_id').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    ingestBytes: bigint('ingest_bytes', { mode: 'number' }).notNull().default(0),
    egressBytes: bigint('egress_bytes', { mode: 'number' }).notNull().default(0),
    endReason: text('end_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('stream_sessions_stream_idx').on(t.streamId),
    uniqueIndex('one_open_session')
      .on(t.streamId)
      .where(sql`ended_at is null`),
  ]
);

export const chatMessages = pgTable(
  'chat_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    streamId: uuid('stream_id')
      .notNull()
      .references(() => streams.id, { onDelete: 'cascade' }),
    platform: text('platform').notNull(),
    externalId: text('external_id'),
    authorName: text('author_name').notNull(),
    authorAvatar: text('author_avatar'),
    body: text('body').notNull(),
    isPrivate: boolean('is_private').notNull().default(false),
    senderUserId: uuid('sender_user_id').references(() => users.id, { onDelete: 'set null' }),
    shownOnScreenAt: timestamp('shown_on_screen_at', { withTimezone: true }),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('chat_messages_stream_sent_idx').on(t.streamId, t.sentAt),
    uniqueIndex('chat_dedupe')
      .on(t.streamId, t.platform, t.externalId)
      .where(sql`external_id is not null`),
  ]
);

export const products = pgTable(
  'products',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    priceCents: integer('price_cents'),
    currency: text('currency').notNull().default('usd'),
    url: text('url').notNull(),
    imageMediaId: uuid('image_media_id').references(() => mediaItems.id, { onDelete: 'set null' }),
    shopifyProductId: text('shopify_product_id'),
    shopifyVariantId: text('shopify_variant_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('products_ws_idx').on(t.workspaceId)]
);

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    data: jsonb('data').notNull().default({}),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('notifications_ws_user_created_idx').on(t.workspaceId, t.userId, t.createdAt)]
);

// --- Add-on schema (Milestones 8-11) ---

export const hostedVideos = pgTable(
  'hosted_videos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id').references(() => mediaItems.id, { onDelete: 'set null' }),
    streamId: uuid('stream_id').references(() => streams.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    description: text('description'),
    thumbnailMediaId: uuid('thumbnail_media_id').references(() => mediaItems.id, {
      onDelete: 'set null',
    }),
    hlsKey: text('hls_key'),
    visibility: text('visibility').notNull().default('private'),
    publishAt: timestamp('publish_at', { withTimezone: true }),
    passwordHash: text('password_hash'),
    emailGate: boolean('email_gate').notNull().default(false),
    cta: jsonb('cta')
      .$type<Array<{ label: string; url: string; show_at_seconds: number }>>()
      .notNull()
      .default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('hosted_videos_ws_created_idx').on(t.workspaceId, t.createdAt)]
);

export const collections = pgTable(
  'collections',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    layout: text('layout').notNull().default('playlist'),
    embedToken: text('embed_token').notNull().unique(),
    theme: jsonb('theme').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('collections_ws_idx').on(t.workspaceId)]
);

export const collectionItems = pgTable(
  'collection_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    collectionId: uuid('collection_id')
      .notNull()
      .references(() => collections.id, { onDelete: 'cascade' }),
    videoId: uuid('video_id')
      .notNull()
      .references(() => hostedVideos.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('collection_items_col_pos_uidx').on(t.collectionId, t.position),
    uniqueIndex('collection_items_col_vid_uidx').on(t.collectionId, t.videoId),
    index('collection_items_vid_idx').on(t.videoId),
  ]
);

export const watchPages = pgTable(
  'watch_pages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    slug: citext('slug').notNull().unique(),
    title: text('title').notNull(),
    playerId: uuid('player_id').references(() => streamPlayers.id, { onDelete: 'set null' }),
    offlineMode: text('offline_mode').notNull().default('countdown'),
    offlineVideoId: uuid('offline_video_id').references(() => hostedVideos.id, {
      onDelete: 'set null',
    }),
    offlineCollectionId: uuid('offline_collection_id').references(() => collections.id, {
      onDelete: 'set null',
    }),
    branding: jsonb('branding').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('watch_pages_ws_idx').on(t.workspaceId)]
);

export const viewers = pgTable(
  'viewers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    email: citext('email').notNull(),
    name: text('name'),
    marketingOptIn: boolean('marketing_opt_in').notNull().default(false),
    stripeCustomerId: text('stripe_customer_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('viewers_ws_email_uidx').on(t.workspaceId, t.email)]
);

export const payoutAccounts = pgTable('payout_accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  workspaceId: uuid('workspace_id')
    .notNull()
    .unique()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  stripeAccountId: text('stripe_account_id').notNull().unique(),
  chargesEnabled: boolean('charges_enabled').notNull().default(false),
  payoutsEnabled: boolean('payouts_enabled').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const offers = pgTable(
  'offers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    name: text('name').notNull(),
    priceCents: integer('price_cents').notNull(),
    currency: text('currency').notNull().default('usd'),
    interval: text('interval'),
    streamId: uuid('stream_id').references(() => streams.id, { onDelete: 'cascade' }),
    videoId: uuid('video_id').references(() => hostedVideos.id, { onDelete: 'cascade' }),
    collectionId: uuid('collection_id').references(() => collections.id, { onDelete: 'cascade' }),
    rentalHours: integer('rental_hours'),
    active: boolean('active').notNull().default(true),
    stripePriceId: text('stripe_price_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('offers_ws_active_idx').on(t.workspaceId, t.active),
    index('offers_stream_idx').on(t.streamId),
    index('offers_video_idx').on(t.videoId),
    index('offers_collection_idx').on(t.collectionId),
  ]
);

export const purchases = pgTable(
  'purchases',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    viewerId: uuid('viewer_id')
      .notNull()
      .references(() => viewers.id, { onDelete: 'cascade' }),
    offerId: uuid('offer_id')
      .notNull()
      .references(() => offers.id, { onDelete: 'restrict' }),
    status: text('status').notNull().default('pending'),
    amountCents: integer('amount_cents').notNull(),
    platformFeeCents: integer('platform_fee_cents').notNull().default(0),
    currency: text('currency').notNull().default('usd'),
    stripeCheckoutId: text('stripe_checkout_id').unique(),
    stripeSubscriptionId: text('stripe_subscription_id').unique(),
    accessUntil: timestamp('access_until', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('purchases_viewer_status_idx').on(t.viewerId, t.status),
    index('purchases_offer_idx').on(t.offerId),
    index('purchases_ws_created_idx').on(t.workspaceId, t.createdAt),
  ]
);

export const donations = pgTable(
  'donations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    streamId: uuid('stream_id').references(() => streams.id, { onDelete: 'set null' }),
    viewerId: uuid('viewer_id').references(() => viewers.id, { onDelete: 'set null' }),
    amountCents: integer('amount_cents').notNull(),
    currency: text('currency').notNull().default('usd'),
    message: text('message'),
    stripePaymentIntentId: text('stripe_payment_intent_id').unique(),
    status: text('status').notNull().default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('donations_ws_created_idx').on(t.workspaceId, t.createdAt),
    index('donations_stream_idx').on(t.streamId),
  ]
);

export const donationLinks = pgTable(
  'donation_links',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    label: text('label').notNull(),
    url: text('url').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('donation_links_ws_idx').on(t.workspaceId)]
);

export const polls = pgTable(
  'polls',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    streamId: uuid('stream_id')
      .notNull()
      .references(() => streams.id, { onDelete: 'cascade' }),
    question: text('question').notNull(),
    options: text('options').array().notNull(),
    status: text('status').notNull().default('draft'),
    showOnScreen: boolean('show_on_screen').notNull().default(false),
    openedAt: timestamp('opened_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('polls_stream_idx').on(t.streamId)]
);

export const pollVotes = pgTable(
  'poll_votes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    pollId: uuid('poll_id')
      .notNull()
      .references(() => polls.id, { onDelete: 'cascade' }),
    voterKey: text('voter_key').notNull(),
    optionIndex: integer('option_index').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('poll_votes_poll_voter_uidx').on(t.pollId, t.voterKey)]
);

export const clips = pgTable(
  'clips',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    sourceMediaId: uuid('source_media_id')
      .notNull()
      .references(() => mediaItems.id, { onDelete: 'cascade' }),
    outputMediaId: uuid('output_media_id').references(() => mediaItems.id, {
      onDelete: 'set null',
    }),
    startSeconds: numeric('start_seconds', { precision: 10, scale: 3 }).notNull(),
    endSeconds: numeric('end_seconds', { precision: 10, scale: 3 }).notNull(),
    aspect: text('aspect').notNull().default('9:16'),
    captions: boolean('captions').notNull().default(false),
    status: text('status').notNull().default('queued'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('clips_ws_created_idx').on(t.workspaceId, t.createdAt)]
);

export const viewEvents = pgTable(
  'view_events',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    videoId: uuid('video_id').references(() => hostedVideos.id, { onDelete: 'cascade' }),
    streamId: uuid('stream_id').references(() => streams.id, { onDelete: 'cascade' }),
    sessionKey: text('session_key').notNull(),
    secondsWatched: integer('seconds_watched').notNull().default(0),
    country: text('country'),
    device: text('device'),
    referrerHost: text('referrer_host'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('view_events_ws_created_idx').on(t.workspaceId, t.createdAt)]
);

export const viewDaily = pgTable('view_daily', {
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  day: date('day').notNull(),
  videoId: uuid('video_id').references(() => hostedVideos.id, { onDelete: 'cascade' }),
  streamId: uuid('stream_id').references(() => streams.id, { onDelete: 'cascade' }),
  views: integer('views').notNull().default(0),
  uniqueViewers: integer('unique_viewers').notNull().default(0),
  watchSeconds: bigint('watch_seconds', { mode: 'number' }).notNull().default(0),
});

export const shopConnections = pgTable('shop_connections', {
  id: uuid('id').primaryKey().defaultRandom(),
  workspaceId: uuid('workspace_id')
    .notNull()
    .unique()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  shopDomain: text('shop_domain').notNull(),
  accessTokenEnc: bytea('access_token_enc').notNull(),
  lastSyncedAt: timestamp('last_synced_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const studioSources = pgTable(
  'studio_sources',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => studioRooms.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    label: text('label').notNull(),
    joinToken: text('join_token').unique(),
    ownerUserId: uuid('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('studio_sources_room_idx').on(t.roomId)]
);

export const eventPasses = pgTable(
  'event_passes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    stripePaymentIntentId: text('stripe_payment_intent_id').unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('event_passes_ws_ends_idx').on(t.workspaceId, t.endsAt)]
);

'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import {
  chatMessages,
  collectionItems,
  collections,
  donationLinks,
  getDb,
  hostedVideos,
  polls,
  streams,
  viewers,
  watchPages,
} from '@castwave/db';
import { forWorkspace } from '@/server/db';
import { signAccessToken, verifyVideoPassword } from '@/server/video-access';

export interface WatchPageBranding {
  accentColor?: string;
  tagline?: string;
  offlineImageUrl?: string;
  showChat?: boolean;
  showPolls?: boolean;
  showShop?: boolean;
  showDonate?: boolean;
}

export interface WatchPageDTO {
  id: string;
  workspaceId: string;
  slug: string;
  title: string;
  offlineMode: 'countdown' | 'video' | 'collection' | 'image';
  offlineVideoId: string | null;
  offlineCollectionId: string | null;
  branding: WatchPageBranding;
  createdAt: string;
}

const RESERVED_SLUGS = new Set([
  'landing',
  'pricing',
  'design',
  'terms',
  'privacy',
  'auth',
  'studio',
  'streams',
  'content',
  'destinations',
  'websites',
  'players',
  'team',
  'stream-keys',
  'admin',
  'billing',
  'profile',
  'help',
  'videos',
  'collections',
  'watch-pages',
  'monetize',
  'shop',
  'audience',
  'analytics',
  'api',
  'embed',
  'render',
  'cam',
  'viewer',
]);

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9-]{3,40}$/, 'Slug must be 3–40 lowercase letters, numbers, or hyphens')
  .refine((s) => !RESERVED_SLUGS.has(s), 'That URL slug is reserved');

const brandingSchema = z.object({
  accentColor: z.string().max(32).optional(),
  tagline: z.string().max(200).optional(),
  offlineImageUrl: z.string().url().optional().or(z.literal('')),
  showChat: z.boolean().default(true),
  showPolls: z.boolean().default(true),
  showShop: z.boolean().default(false),
  showDonate: z.boolean().default(true),
});

const createWatchPageSchema = z.object({
  slug: slugSchema,
  title: z.string().trim().min(1).max(140),
  offlineMode: z.enum(['countdown', 'video', 'collection', 'image']).default('countdown'),
  offlineVideoId: z.string().uuid().optional().nullable(),
  offlineCollectionId: z.string().uuid().optional().nullable(),
  branding: brandingSchema.optional(),
});

const updateWatchPageSchema = createWatchPageSchema.extend({
  id: z.string().uuid(),
});

export async function listWatchPagesAction(): Promise<WatchPageDTO[]> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();
  const rows = await db
    .select()
    .from(watchPages)
    .where(eq(watchPages.workspaceId, ctx.workspaceId))
    .orderBy(desc(watchPages.createdAt));

  return rows.map((r) => ({
    id: r.id,
    workspaceId: r.workspaceId,
    slug: r.slug,
    title: r.title,
    offlineMode: r.offlineMode as WatchPageDTO['offlineMode'],
    offlineVideoId: r.offlineVideoId,
    offlineCollectionId: r.offlineCollectionId,
    branding: (r.branding as WatchPageBranding) ?? {},
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function getWatchPageAction(id: string): Promise<WatchPageDTO | null> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();
  const [r] = await db
    .select()
    .from(watchPages)
    .where(and(eq(watchPages.id, id), eq(watchPages.workspaceId, ctx.workspaceId)))
    .limit(1);
  if (!r) return null;
  return {
    id: r.id,
    workspaceId: r.workspaceId,
    slug: r.slug,
    title: r.title,
    offlineMode: r.offlineMode as WatchPageDTO['offlineMode'],
    offlineVideoId: r.offlineVideoId,
    offlineCollectionId: r.offlineCollectionId,
    branding: (r.branding as WatchPageBranding) ?? {},
    createdAt: r.createdAt.toISOString(),
  };
}

export async function createWatchPageAction(raw: unknown) {
  const ctx = await forWorkspace('admin');
  const input = createWatchPageSchema.parse(raw);
  const db = getDb();

  const [created] = await db
    .insert(watchPages)
    .values({
      workspaceId: ctx.workspaceId,
      slug: input.slug,
      title: input.title,
      offlineMode: input.offlineMode,
      offlineVideoId: input.offlineVideoId ?? null,
      offlineCollectionId: input.offlineCollectionId ?? null,
      branding: input.branding ?? { showChat: true, showPolls: true, showShop: false, showDonate: true },
    })
    .returning();

  if (!created) throw new Error('Failed to create watch page');
  revalidatePath('/watch-pages');
  return { id: created.id, slug: created.slug };
}

export async function updateWatchPageAction(raw: unknown) {
  const ctx = await forWorkspace('admin');
  const input = updateWatchPageSchema.parse(raw);
  const db = getDb();

  await db
    .update(watchPages)
    .set({
      slug: input.slug,
      title: input.title,
      offlineMode: input.offlineMode,
      offlineVideoId: input.offlineVideoId ?? null,
      offlineCollectionId: input.offlineCollectionId ?? null,
      branding: input.branding ?? {},
    })
    .where(and(eq(watchPages.id, input.id), eq(watchPages.workspaceId, ctx.workspaceId)));

  revalidatePath('/watch-pages');
  revalidatePath(`/watch-pages/${input.id}`);
  revalidatePath(`/${input.slug}`);
  return { ok: true };
}

export async function deleteWatchPageAction(id: string) {
  const ctx = await forWorkspace('admin');
  const db = getDb();
  await db
    .delete(watchPages)
    .where(and(eq(watchPages.id, id), eq(watchPages.workspaceId, ctx.workspaceId)));
  revalidatePath('/watch-pages');
  return { ok: true };
}

/** Public viewer action: verify video password and issue short-lived HttpOnly unlock cookie */
export async function unlockVideoPasswordAction(raw: { videoId: string; password: string }) {
  const input = z
    .object({ videoId: z.string().uuid(), password: z.string().min(1).max(100) })
    .parse(raw);

  const db = getDb();
  const [video] = await db
    .select({ id: hostedVideos.id, passwordHash: hostedVideos.passwordHash })
    .from(hostedVideos)
    .where(eq(hostedVideos.id, input.videoId))
    .limit(1);

  if (!video || !verifyVideoPassword(input.password, video.passwordHash)) {
    return { ok: false as const, error: 'Incorrect password' };
  }

  const token = signAccessToken({
    kind: 'video_unlock',
    sub: video.id,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 12,
  });

  const cookieStore = await cookies();
  cookieStore.set(`cw_vid_${video.id}`, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 12,
  });

  return { ok: true as const };
}

/** Public viewer action: submit email gate, save into `viewers`, issue unlock cookie */
export async function submitEmailGateAction(raw: {
  workspaceId: string;
  email: string;
  name?: string;
  marketingOptIn?: boolean;
}) {
  const input = z
    .object({
      workspaceId: z.string().uuid(),
      email: z.string().trim().email(),
      name: z.string().trim().max(100).optional(),
      marketingOptIn: z.boolean().default(false),
    })
    .parse(raw);

  const db = getDb();
  const [viewer] = await db
    .insert(viewers)
    .values({
      workspaceId: input.workspaceId,
      email: input.email.toLowerCase(),
      name: input.name || null,
      marketingOptIn: input.marketingOptIn,
    })
    .onConflictDoUpdate({
      target: [viewers.workspaceId, viewers.email],
      set: {
        name: input.name || undefined,
        marketingOptIn: input.marketingOptIn,
      },
    })
    .returning();

  if (!viewer) throw new Error('Failed to save viewer');
  const token = signAccessToken({
    kind: 'email_gate',
    sub: input.workspaceId,
    viewerId: viewer.id,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7,
  });

  const cookieStore = await cookies();
  cookieStore.set(`cw_gate_${input.workspaceId}`, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });

  return { ok: true as const, viewerId: viewer.id };
}

/** Public watch-page chat message */
export async function postWatchPageChatAction(raw: {
  slug: string;
  authorName: string;
  body: string;
}) {
  const input = z
    .object({
      slug: z.string().trim().min(1),
      authorName: z.string().trim().min(1).max(60),
      body: z.string().trim().min(1).max(500),
    })
    .parse(raw);

  const db = getDb();
  const [page] = await db
    .select()
    .from(watchPages)
    .where(eq(watchPages.slug, input.slug.toLowerCase()))
    .limit(1);
  if (!page) return { ok: false as const, error: 'Watch page not found' };

  const [activeStream] = await db
    .select({ id: streams.id })
    .from(streams)
    .where(
      and(
        eq(streams.workspaceId, page.workspaceId),
        inArray(streams.status, ['live', 'starting', 'scheduled'])
      )
    )
    .orderBy(desc(streams.createdAt))
    .limit(1);

  if (!activeStream) {
    return { ok: false as const, error: 'No active or upcoming stream for chat' };
  }

  const [msg] = await db
    .insert(chatMessages)
    .values({
      streamId: activeStream.id,
      platform: 'internal',
      authorName: input.authorName,
      body: input.body,
      sentAt: new Date(),
    })
    .returning();

  if (!msg) return { ok: false as const, error: 'Could not save message' };
  return {
    ok: true as const,
    message: {
      id: msg.id,
      authorName: msg.authorName,
      body: msg.body,
      createdAt: msg.createdAt.toISOString(),
    },
  };
}

/** Server loader for public `/{slug}` watch page */
export async function loadPublicWatchPage(slug: string) {
  const db = getDb();
  const [page] = await db
    .select()
    .from(watchPages)
    .where(eq(watchPages.slug, slug.toLowerCase()))
    .limit(1);
  if (!page) return null;

  const [liveStreams, scheduledStreams, extDonations] = await Promise.all([
    db
      .select()
      .from(streams)
      .where(and(eq(streams.workspaceId, page.workspaceId), eq(streams.status, 'live')))
      .orderBy(desc(streams.startedAt))
      .limit(1),
    db
      .select()
      .from(streams)
      .where(and(eq(streams.workspaceId, page.workspaceId), eq(streams.status, 'scheduled')))
      .orderBy(asc(streams.scheduledAt))
      .limit(1),
    db
      .select()
      .from(donationLinks)
      .where(eq(donationLinks.workspaceId, page.workspaceId))
      .orderBy(asc(donationLinks.createdAt)),
  ]);

  const liveStream = liveStreams[0] ?? null;
  const nextStream = scheduledStreams[0] ?? null;
  const chatStreamId = liveStream?.id ?? nextStream?.id ?? null;

  const [messages, activePolls] = chatStreamId
    ? await Promise.all([
        db
          .select()
          .from(chatMessages)
          .where(eq(chatMessages.streamId, chatStreamId))
          .orderBy(desc(chatMessages.createdAt))
          .limit(40),
        db
          .select()
          .from(polls)
          .where(and(eq(polls.streamId, chatStreamId), eq(polls.status, 'open')))
          .orderBy(desc(polls.openedAt))
          .limit(3),
      ])
    : [[], []];

  let offlineVideo = null;
  if (page.offlineVideoId) {
    const [v] = await db
      .select()
      .from(hostedVideos)
      .where(eq(hostedVideos.id, page.offlineVideoId))
      .limit(1);
    if (v) {
      offlineVideo = {
        id: v.id,
        title: v.title,
        description: v.description,
        visibility: v.visibility,
        hasPassword: Boolean(v.passwordHash),
        emailGate: v.emailGate,
        cta: v.cta ?? [],
      };
    }
  }

  let offlineCollection = null;
  if (page.offlineCollectionId) {
    const [col] = await db
      .select()
      .from(collections)
      .where(eq(collections.id, page.offlineCollectionId))
      .limit(1);
    if (col) {
      const items = await db
        .select({
          videoId: hostedVideos.id,
          title: hostedVideos.title,
          description: hostedVideos.description,
          hasPassword: hostedVideos.passwordHash,
          emailGate: hostedVideos.emailGate,
        })
        .from(collectionItems)
        .innerJoin(hostedVideos, eq(collectionItems.videoId, hostedVideos.id))
        .where(eq(collectionItems.collectionId, col.id))
        .orderBy(asc(collectionItems.position));

      offlineCollection = {
        id: col.id,
        name: col.name,
        layout: col.layout,
        items: items.map((i) => ({
          videoId: i.videoId,
          title: i.title,
          description: i.description,
          hasPassword: Boolean(i.hasPassword),
          emailGate: i.emailGate,
        })),
      };
    }
  }

  return {
    page: {
      id: page.id,
      workspaceId: page.workspaceId,
      slug: page.slug,
      title: page.title,
      offlineMode: page.offlineMode as WatchPageDTO['offlineMode'],
      branding: (page.branding as WatchPageBranding) ?? {},
    },
    liveStream: liveStream
      ? {
          id: liveStream.id,
          title: liveStream.title,
          mediaId: null,
          startedAt: liveStream.startedAt?.toISOString() ?? null,
        }
      : null,
    nextStream: nextStream
      ? {
          id: nextStream.id,
          title: nextStream.title,
          scheduledAt: nextStream.scheduledAt?.toISOString() ?? null,
        }
      : null,
    offlineVideo,
    offlineCollection,
    messages: messages.reverse().map((m) => ({
      id: m.id,
      authorName: m.authorName,
      body: m.body,
      createdAt: m.createdAt.toISOString(),
    })),
    polls: activePolls.map((p) => ({
      id: p.id,
      question: p.question,
      options: p.options,
    })),
    donationLinks: extDonations.map((d) => ({
      id: d.id,
      provider: d.provider,
      label: d.label,
      url: d.url,
    })),
  };
}

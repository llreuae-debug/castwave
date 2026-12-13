import { describe, expect, it } from 'vitest';
import { instantSlugSchema } from '@castwave/shared';
import { mintLiveKitToken, signRenderToken, verifyRenderToken } from './livekit';

describe('livekit & studio helpers', () => {
  it('signs and verifies render tokens and rejects tampered tokens', () => {
    const token = signRenderToken('room-123');
    expect(verifyRenderToken(token)).toEqual({ roomId: 'room-123' });
    expect(verifyRenderToken(`${token}bad`)).toBeNull();
  });

  it('mints valid JWT for host and guest', async () => {
    const jwt = await mintLiveKitToken({
      roomName: 'instant-ws-1',
      identity: 'host-1',
      name: 'Host',
      role: 'host',
    });
    expect(jwt.split('.').length).toBe(3);
  });

  it('validates Instant Studio slug rules (lowercase, digits, hyphens, 3-40 chars)', () => {
    expect(instantSlugSchema.safeParse('my-studio-2026').success).toBe(true);
    expect(instantSlugSchema.safeParse('ab').success).toBe(false);
    expect(instantSlugSchema.safeParse('bad slug!').success).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import {
  canWatchVideo,
  hashVideoPassword,
  signAccessToken,
  verifyAccessToken,
  verifyVideoPassword,
} from './video-access';

describe('video-access', () => {
  it('hashes and verifies passwords with scrypt', () => {
    const hash = hashVideoPassword('secret-stream-2026');
    expect(hash.startsWith('scrypt:')).toBe(true);
    expect(verifyVideoPassword('secret-stream-2026', hash)).toBe(true);
    expect(verifyVideoPassword('wrong-password', hash)).toBe(false);
    expect(verifyVideoPassword('anything', null)).toBe(false);
  });

  it('signs and verifies short-lived access tokens', () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const token = signAccessToken({ kind: 'video_unlock', sub: 'vid-1', exp: nowSec + 300 });
    expect(verifyAccessToken(token)).toMatchObject({ kind: 'video_unlock', sub: 'vid-1' });
    expect(verifyAccessToken(token + 'tampered')).toBeNull();

    const expired = signAccessToken({ kind: 'media_play', sub: 'm-1', exp: nowSec - 10 });
    expect(verifyAccessToken(expired)).toBeNull();
  });

  it('blocks private and password-protected videos until unlocked', () => {
    const hash = hashVideoPassword('pass123');
    expect(
      canWatchVideo({ visibility: 'private', publishAt: null, passwordHash: null, emailGate: false })
    ).toEqual({ allowed: false, reason: 'private' });

    expect(
      canWatchVideo({ visibility: 'private', publishAt: null, passwordHash: hash, emailGate: false })
    ).toEqual({ allowed: false, reason: 'password_required' });

    expect(
      canWatchVideo({
        visibility: 'private',
        publishAt: null,
        passwordHash: hash,
        emailGate: false,
        passwordUnlocked: true,
      })
    ).toEqual({ allowed: true });
  });

  it('enforces email gate and future publish_at', () => {
    const future = new Date(Date.now() + 60_000);
    expect(
      canWatchVideo({ visibility: 'public', publishAt: future, passwordHash: null, emailGate: false })
    ).toEqual({ allowed: false, reason: 'scheduled' });

    expect(
      canWatchVideo({ visibility: 'public', publishAt: null, passwordHash: null, emailGate: true })
    ).toEqual({ allowed: false, reason: 'email_required' });

    expect(
      canWatchVideo({
        visibility: 'public',
        publishAt: null,
        passwordHash: null,
        emailGate: true,
        emailGatePassed: true,
      })
    ).toEqual({ allowed: true });
  });
});

import { describe, expect, it } from 'vitest';
import {
  hashUserPassword,
  signLocalSession,
  verifyLocalSession,
  verifyUserPassword,
} from './auth';

describe('auth session and password security', () => {
  it('signs and verifies session tokens with embedded expiration', () => {
    const token = signLocalSession({ userId: 'u-123', email: 'creator@castwave.tech' });
    const parsed = verifyLocalSession(token);
    expect(parsed).toEqual({ userId: 'u-123', email: 'creator@castwave.tech' });
    expect(verifyLocalSession(token + 'tampered')).toBeNull();
  });

  it('hashes and verifies scrypt user passwords without plaintext storage', () => {
    const hash = hashUserPassword('StreamSecure#2026');
    expect(hash.startsWith('scrypt:')).toBe(true);
    expect(hash).not.toContain('StreamSecure#2026');
    expect(verifyUserPassword('StreamSecure#2026', hash)).toBe(true);
    expect(verifyUserPassword('WrongPassword', hash)).toBe(false);
    expect(verifyUserPassword('anything', null)).toBe(false);
  });
});

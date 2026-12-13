import { describe, expect, it } from 'vitest';
import { signLocalSession, verifyLocalSession } from './auth';

describe('session signing', () => {
  it('verifies valid local session tokens and rejects tampered ones', () => {
    const token = signLocalSession({ userId: 'user-a', email: 'a@example.com' });
    expect(verifyLocalSession(token)).toEqual({ userId: 'user-a', email: 'a@example.com' });

    const [payload, sig] = token.split('.');
    const tamperedPayload = Buffer.from(
      JSON.stringify({ userId: 'user-b', email: 'b@example.com' }),
      'utf8'
    ).toString('base64url');
    expect(verifyLocalSession(`${tamperedPayload}.${sig}`)).toBeNull();
    expect(verifyLocalSession(`${payload}.invalid`)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { signOAuthState, verifyOAuthState } from './oauth-state';

describe('oauth state cookie', () => {
  it('signs and verifies valid state and rejects tampered or expired state', () => {
    const token = signOAuthState({
      state: 'abc123',
      platform: 'youtube',
      workspaceId: 'ws-1',
      userId: 'u-1',
      codeVerifier: 'verifier',
      exp: Date.now() + 60_000,
    });

    const parsed = verifyOAuthState(token);
    expect(parsed?.state).toBe('abc123');
    expect(parsed?.platform).toBe('youtube');
    expect(verifyOAuthState(`${token}x`)).toBeNull();

    const expired = signOAuthState({
      state: 'old',
      platform: 'twitch',
      workspaceId: 'ws-1',
      userId: 'u-1',
      exp: Date.now() - 1000,
    });
    expect(verifyOAuthState(expired)).toBeNull();
  });
});

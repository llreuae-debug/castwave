import { describe, expect, it } from 'vitest';
import {
  buildGoogleAuthUrl,
  generatePkcePair,
  sanitizeNextPath,
} from './google-oauth';

describe('google-oauth', () => {
  it('generates valid PKCE S256 verifier and challenge', () => {
    const { codeVerifier, codeChallenge } = generatePkcePair();
    expect(codeVerifier.length).toBeGreaterThanOrEqual(43);
    expect(codeChallenge.length).toBeGreaterThanOrEqual(43);
    expect(codeChallenge).not.toEqual(codeVerifier);
  });

  it('builds Google OAuth authorization URL with PKCE and state', () => {
    const url = new URL(
      buildGoogleAuthUrl({
        clientId: 'test-client-id.apps.googleusercontent.com',
        redirectUri: 'https://castwave-ten.vercel.app/api/auth/google/callback',
        state: 'state-123',
        codeChallenge: 'challenge-xyz',
      })
    );
    expect(url.origin).toBe('https://accounts.google.com');
    expect(url.searchParams.get('client_id')).toBe('test-client-id.apps.googleusercontent.com');
    expect(url.searchParams.get('redirect_uri')).toBe(
      'https://castwave-ten.vercel.app/api/auth/google/callback'
    );
    expect(url.searchParams.get('scope')).toBe('openid email profile');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('state')).toBe('state-123');
  });

  it('sanitizes open redirect paths', () => {
    expect(sanitizeNextPath('/streams')).toBe('/streams');
    expect(sanitizeNextPath('//evil.com')).toBe('/');
    expect(sanitizeNextPath('https://evil.com')).toBe('/');
    expect(sanitizeNextPath(null)).toBe('/');
  });
});

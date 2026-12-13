import { describe, expect, it, beforeAll } from 'vitest';
import crypto from 'node:crypto';
import { encrypt, decrypt } from './crypto.js';

describe('crypto', () => {
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = crypto.randomBytes(32).toString('base64');
  });

  it('round-trips plaintext through AES-256-GCM', () => {
    const secret = 'live_stream_key_abc123_!@#$';
    const encrypted = encrypt(secret);
    expect(Buffer.isBuffer(encrypted)).toBe(true);
    expect(encrypted.toString('utf8')).not.toContain(secret);
    expect(decrypt(encrypted)).toBe(secret);
  });

  it('produces unique ciphertexts for identical plaintexts', () => {
    const a = encrypt('same-secret');
    const b = encrypt('same-secret');
    expect(a.equals(b)).toBe(false);
    expect(decrypt(a)).toBe('same-secret');
    expect(decrypt(b)).toBe('same-secret');
  });
});
